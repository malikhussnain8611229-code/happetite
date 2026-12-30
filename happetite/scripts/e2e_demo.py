#!/usr/bin/env python
"""End-to-end run against a LIVE server; optionally records docs/EXAMPLES.md.

Needs an EMPTY migrated database, a running server using the console email/SMS backends with its
output in a file, and `pip install -r requirements-dev.txt`. See docs/SETUP.md.
    python scripts/e2e_demo.py --server-log server.log --record docs/EXAMPLES.md
Development only: it creates demo accounts.
"""
import argparse
import asyncio
import io
import json
import os
import quopri
import re
import subprocess
import sys
import time
import uuid
from pathlib import Path

import requests
import websockets
from PIL import Image

parser = argparse.ArgumentParser()
parser.add_argument("--base", default="http://127.0.0.1:8000")
parser.add_argument("--server-log", required=True)
parser.add_argument("--record")
args = parser.parse_args()

API = args.base + "/api/v1"
ORIGIN = "http://localhost:3000"
PASSWORD = "Demo!Passw0rd-2026"
ROOT = Path(__file__).resolve().parent.parent
examples = []


def png():
    buffer = io.BytesIO()
    Image.new("RGB", (64, 64), "orange").save(buffer, "PNG")
    return buffer.getvalue()


def shorten(value):
    if isinstance(value, dict):
        return {k: ("<redacted>" if k in ("csrf_token", "password", "token") else shorten(v))
                for k, v in value.items()}
    if isinstance(value, list):
        return [shorten(v) for v in value[:1]] + (["..."] if len(value) > 1 else [])
    return value


class Client:
    def __init__(self):
        self.s = requests.Session()
        self.call("GET", "/auth/csrf/")

    def call(self, method, path, body=None, expect=None, title=None, files=None, headers=None):
        headers = dict(headers or {})
        token = self.s.cookies.get("happetite_csrftoken")
        if method != "GET" and token:
            headers["X-CSRFToken"] = token
        kwargs = {"data": body, "files": files} if files else {"json": body}
        r = self.s.request(method, API + path, headers=headers, timeout=15, **kwargs)
        expected = expect or ((200, 201, 204))
        expected = (expected,) if isinstance(expected, int) else expected
        if r.status_code not in expected:
            sys.exit(f"FAILED {method} {path}: {r.status_code} {r.text[:600]}")
        payload = r.json() if r.content and "json" in r.headers.get("content-type", "") else None
        if title:
            examples.append((title, method, "/api/v1" + path, shorten(body) if body else None, files is not None,
                             headers.get("Idempotency-Key"), r.status_code, shorten(payload)))
            print(f"ok  {r.status_code}  {title}")
        return payload["data"] if payload and payload.get("success") else payload

    def login(self, email, title=None):
        return self.call("POST", "/auth/login/", {"email": email, "password": PASSWORD}, title=title)

    def cookie_header(self):
        return {"Cookie": "happetite_session=" + self.s.cookies["happetite_session"]}


def log_search(pattern):
    for _ in range(20):
        raw = Path(args.server_log).read_bytes()
        found = re.findall(pattern, quopri.decodestring(raw).decode("utf-8", "replace"))
        if found:
            return found[-1]
        time.sleep(0.25)
    sys.exit(f"Not found in server log: {pattern}")


def register(kind, email, name, phone, title=None):
    client = Client()
    user = client.call("POST", f"/auth/register/{kind}/",
                       {"email": email, "password": PASSWORD, "full_name": name, "phone": phone}, title=title)
    return client, user


def verify_contacts(client, user, record=False):
    token = log_search(rf"uid={user['id']}&token=([\w-]+)")
    client.call("POST", "/auth/email/verify/", {"uid": user["id"], "token": token},
                title="Verify email" if record else None)
    client.login(user["email"], title="Log in (sets the session cookie)" if record else None)
    client.call("POST", "/auth/phone/send-otp/", title="Request a phone OTP" if record else None)
    code = log_search(rf"SMS to {re.escape(user['phone'])}: .*?(\d{{6}})")
    client.call("POST", "/auth/phone/verify/", {"code": code}, title="Verify phone" if record else None)


async def live_tracking(customer, rider, number):
    url = args.base.replace("http", "ws", 1) + f"/ws/tracking/{number}/"
    async with websockets.connect(url, origin=ORIGIN, additional_headers=customer.cookie_header()) as watcher, \
            websockets.connect(url, origin=ORIGIN, additional_headers=rider.cookie_header()) as sender:
        await watcher.recv()
        await sender.recv()
        fix = {"type": "location", "latitude": 31.515, "longitude": 74.352, "accuracy": 6}
        await sender.send(json.dumps(fix))
        ack = json.loads(await asyncio.wait_for(sender.recv(), 5))
        received = json.loads(await asyncio.wait_for(watcher.recv(), 5))
    assert ack["stored"] and received["type"] == "location", (ack, received)
    print("ok  WS   rider position reached the customer through Redis")
    examples.append(("Live tracking over WebSocket", "WS", f"/ws/tracking/{number}/", fix, False, None, 101,
                     received))


def main():
    env = {**os.environ, "DJANGO_SUPERUSER_PASSWORD": PASSWORD, "DJANGO_SUPERUSER_FULL_NAME": "Owner"}
    subprocess.run([sys.executable, str(ROOT / "manage.py"), "createsuperuser", "--noinput",
                    "--email", "admin@demo.local"], env=env, check=True)
    admin = Client()
    admin.login("admin@demo.local")
    admin.call("PATCH", "/restaurant/settings/", {"delivery_fee": "150.00", "phone": "+924235000000"},
               title="Admin updates restaurant settings")
    admin.call("POST", "/admin/managers/", {
        "email": "manager@demo.local", "password": PASSWORD, "full_name": "Maria Manager",
        "phone": "+923000000001"}, title="Admin creates a manager")
    manager = Client()
    manager.login("manager@demo.local")

    category = admin.call("POST", "/catalog/categories/", {"name": "Burgers"}, title="Create a category")
    product = manager.call("POST", "/catalog/products/", {
        "name": "Zinger Burger", "price": "450.00", "category": category["id"], "preparation_minutes": 12},
        title="Manager creates a product")
    manager.call("POST", f"/catalog/products/{product['id']}/images/", {},
                 files={"image": ("z.png", png(), "image/png")}, title="Upload a product image")
    manager.call("POST", f"/inventory/items/{product['id']}/add/", {"quantity": 40}, title="Add stock")

    customer, user = register("customer", "customer@demo.local", "Ali Customer", "+923000000002",
                              "Register a customer")
    verify_contacts(customer, user, record=True)
    customer.call("GET", "/catalog/products/?search=zinger", title="Search the menu")
    address = customer.call("POST", "/customer/addresses/", {
        "recipient_name": "Ali", "phone": "+923000000002", "line1": "12 Canal Road", "city": "Lahore",
        "latitude": "31.520400", "longitude": "74.358700"}, title="Add a delivery address")

    rider, rider_user = register("rider", "rider@demo.local", "Bilal Rider", "+923000000003")
    rider.login("rider@demo.local")
    image = lambda: ("doc.png", png(), "image/png")  # noqa: E731
    application = rider.call("POST", "/rider/application/", {
        "full_name": "Bilal Rider", "phone": "+923000000003", "email": "rider@demo.local", "address": "Lahore",
        "cnic": "35202-7654321-9"}, files={"cnic_front": image(), "cnic_back": image(), "photo": image()},
        title="Rider applies with documents")
    base = f"/admin/rider-applications/{application['id']}"
    admin.call("POST", f"{base}/start-review/", title="Admin starts the review")
    admin.call("POST", f"{base}/verify-identity/", {"approve": True}, title="Admin verifies identity")
    admin.call("POST", f"{base}/approve/", title="Admin approves the rider")
    rider.call("POST", "/rider/availability/", {"online": True}, title="Rider goes online")

    def order(record=False):
        customer.call("POST", "/customer/cart/items/", {"product": product["id"], "quantity": 2},
                      title="Add to cart" if record else None)
        return customer.call("POST", "/orders/", {"address_id": address["id"]},
                             headers={"Idempotency-Key": str(uuid.uuid4())},
                             title="Place an order (Cash on Delivery)" if record else None)

    def dispatch(number, record=False):
        for step in ("confirm", "prepare", "ready"):
            manager.call("POST", f"/staff/orders/{number}/{step}/", title=f"Manager: {step}" if record else None)
        assigned = manager.call("POST", f"/staff/orders/{number}/assign/", {"rider_id": rider_user["id"]},
                                title="Assign a rider" if record else None)
        delivery = assigned["delivery_id"]
        for step in ("accept", "pick-up", "start"):
            rider.call("POST", f"/rider/deliveries/{delivery}/{step}/", title=f"Rider: {step}" if record else None)
        return delivery

    first = order(record=True)
    number = first["order_number"]
    delivery = dispatch(number, record=True)
    asyncio.run(live_tracking(customer, rider, number))
    customer.call("GET", f"/orders/{number}/tracking/", title="Customer polls tracking")
    rider.call("POST", f"/rider/deliveries/{delivery}/complete/", {"code": first["delivery_code"]},
               title="Complete with the customer's code")
    payment = customer.call("GET", "/payments/")["results"][0]["id"]
    rider.call("POST", f"/payments/{payment}/collect/", {"amount": "1050.00"}, title="Rider confirms cash")
    admin.call("POST", f"/payments/{payment}/verify/", {"amount_received": "1050.00"}, title="Verify the cash")
    customer.call("POST", "/reviews/", {"order_number": number, "product": product["id"], "rating": 5},
                  title="Review a delivered item")
    complaint = customer.call("POST", "/complaints/", {
        "category": "LATE_DELIVERY", "description": "Arrived late", "order_number": number}, title="Complaint")
    manager.call("POST", f"/complaints/{complaint['id']}/status/",
                 {"status": "RESOLVED", "resolution_notes": "Apologised"}, title="Resolve the complaint")

    second = order()
    number = second["order_number"]
    delivery = dispatch(number)
    rider.call("POST", f"/rider/deliveries/{delivery}/arrive/", title="Rider arrives")
    for _ in range(2):
        rider.call("POST", f"/rider/deliveries/{delivery}/contact-attempts/",
                   {"method": "CALL", "outcome": "NO_ANSWER"}, title="Log a contact attempt")
    rider.call("POST", f"/rider/deliveries/{delivery}/fail/", {"reason": "CUSTOMER_UNAVAILABLE"},
               title="Report a failed delivery")
    manager.call("POST", f"/staff/deliveries/{delivery}/decide/", {"decision": "RETURN"},
                 title="Manager orders the return")
    rider.call("POST", f"/rider/deliveries/{delivery}/returned/", title="Rider is back")
    manager.call("POST", f"/staff/deliveries/{delivery}/confirm-return/", {
        "food_condition": "SPOILED", "disposition": "DISCARD", "resolution": "Food discarded"},
        title="Restaurant confirms the return")

    admin.call("POST", "/announcements/", {"title": "Eid hours", "body": "Open till 2am", "audience": "ALL"},
               title="Publish an announcement")
    customer.call("GET", "/notifications/?page_size=1", title="Read notifications")
    admin.call("GET", "/reports/summary/", title="Admin summary report")
    admin.call("GET", "/reports/reconciliation/", title="Payment reconciliation")
    customer.call("POST", "/orders/", {"address_id": address["id"]}, expect=400,
                  headers={"Idempotency-Key": str(uuid.uuid4())}, title="Error example: empty cart")
    customer.call("GET", "/staff/orders/", expect=403, title="Error example: wrong role")

    if args.record:
        record(Path(args.record))
    print("\nEnd-to-end run passed.")


def record(path):
    lines = ["# Sample requests and responses", "",
             "Captured from a live run of `scripts/e2e_demo.py` (lists trimmed to one item, secrets redacted).",
             "Unsafe methods send the session cookie and `X-CSRFToken`.", ""]
    for title, method, url, body, multipart, key, status, response in examples:
        lines += [f"## {title}", "", "```http", f"{method} {url}"]
        if key:
            lines.append(f"Idempotency-Key: {key}")
        if multipart:
            lines.append("Content-Type: multipart/form-data   (files omitted)")
        lines.append("```")
        if body:
            lines += ["Request:", "```json", json.dumps(body, indent=2), "```"]
        lines += [f"Response `{status}`:", "```json", json.dumps(response, indent=2)[:2500], "```", ""]
    path.write_text("\n".join(lines))


if __name__ == "__main__":
    main()
