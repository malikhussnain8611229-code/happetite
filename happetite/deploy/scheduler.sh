#!/bin/sh
# Minimal periodic jobs; cron or systemd timers work equally well.
i=0
while true; do
  python manage.py publish_announcements
  if [ $((i % 1440)) -eq 0 ]; then
    python manage.py purge_locations
    python manage.py clearsessions
  fi
  i=$((i + 1))
  sleep 60
done
