"""Private, encrypted-at-rest file storage. Files have no URL; views stream them after authorization."""
from django.conf import settings
from django.core.files.base import ContentFile
from django.core.files.storage import FileSystemStorage
from django.http import HttpResponse
from django.utils.deconstruct import deconstructible

from .crypto import decrypt_bytes, encrypt_bytes


@deconstructible
class EncryptedPrivateStorage(FileSystemStorage):
    @property
    def base_location(self):
        return settings.PRIVATE_MEDIA_ROOT

    @property
    def location(self):
        return str(settings.PRIVATE_MEDIA_ROOT)

    def _save(self, name, content):
        content.seek(0)
        return super()._save(name, ContentFile(encrypt_bytes(content.read())))

    def read_decrypted(self, name):
        with self.open(name, "rb") as fh:
            return decrypt_bytes(fh.read())

    def url(self, name):
        raise ValueError("Private files have no public URL.")


private_storage = EncryptedPrivateStorage()


def private_file_response(field_file, content_type):
    response = HttpResponse(private_storage.read_decrypted(field_file.name), content_type=content_type)
    response["Content-Disposition"] = f'attachment; filename="{field_file.name.rsplit("/", 1)[-1]}"'
    response["Cache-Control"] = "private, no-store"
    response["X-Content-Type-Options"] = "nosniff"
    return response
