from django.urls import path

from . import views

urlpatterns = [
    path("auth/csrf/", views.CSRFView.as_view()),
    path("auth/register/customer/", views.RegisterView.as_view()),
    path("auth/register/rider/", views.RiderRegisterView.as_view()),
    path("auth/login/", views.LoginView.as_view()),
    path("auth/logout/", views.LogoutView.as_view()),
    path("auth/me/", views.MeView.as_view()),
    path("auth/email/verify/", views.EmailVerifyView.as_view()),
    path("auth/email/resend/", views.EmailResendView.as_view()),
    path("auth/phone/send-otp/", views.SendOTPView.as_view()),
    path("auth/phone/verify/", views.VerifyOTPView.as_view()),
    path("auth/password/change/", views.PasswordChangeView.as_view()),
    path("auth/password/reset/", views.PasswordResetRequestView.as_view()),
    path("auth/password/reset/confirm/", views.PasswordResetConfirmView.as_view()),
    path("auth/sessions/", views.SessionListView.as_view()),
    path("auth/sessions/<int:pk>/", views.SessionDetailView.as_view()),
    path("auth/deactivate/", views.DeactivateSelfView.as_view()),
]
