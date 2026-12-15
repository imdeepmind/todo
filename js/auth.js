/**
 * Minimal TODO - Authentication Flow Controller
 */
document.addEventListener('DOMContentLoaded', () => {
    const { theme, api } = TodoApp;

    // Initialize Theme
    theme.initTheme();

    // Alert Helpers
    const showAlert = (message, type = 'error') => {
        const alertEl = document.getElementById('auth-alert');
        if (!alertEl) return;
        alertEl.textContent = message;
        alertEl.className = `auth-alert visible ${type}`;
    };

    const clearAlert = () => {
        const alertEl = document.getElementById('auth-alert');
        if (!alertEl) return;
        alertEl.textContent = '';
        alertEl.className = 'auth-alert';
    };

    // Check URL parameters for status messages
    const urlParams = new URLSearchParams(window.location.search);
    if (urlParams.get('verified') === 'true') {
        showAlert('Email verified successfully! You can now sign in.', 'success');
    } else if (urlParams.get('registered') === 'true') {
        showAlert('Registration initiated. Please verify your email.', 'success');
    } else if (urlParams.get('reset') === 'true') {
        showAlert('Password reset successfully! Please sign in with your new password.', 'success');
    } else if (urlParams.get('deleted') === 'true') {
        showAlert('Your account has been deleted.', 'success');
    }

    // 1. Handle Login Form
    const loginForm = document.getElementById('login-form');
    if (loginForm) {
        loginForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            clearAlert();

            const emailInput = document.getElementById('login-email');
            const passwordInput = document.getElementById('login-password');
            const submitBtn = loginForm.querySelector('button[type="submit"]');

            const email = emailInput ? emailInput.value.trim() : '';
            const password = passwordInput ? passwordInput.value : '';

            if (!email || !password) {
                showAlert('Please provide both email and password.');
                return;
            }

            if (submitBtn) {
                submitBtn.disabled = true;
                submitBtn.textContent = 'Signing In...';
            }

            const res = await api.apiFetch('/auth/login', {
                method: 'POST',
                public: true,
                body: JSON.stringify({ email, password })
            });

            if (!res?.ok) {
                const message = res?.data?.message || 'Invalid email or password.';
                if (res?.status === 403 || message.toLowerCase().includes('not verified')) {
                    sessionStorage.setItem('pending_verification_email', email);
                    const alertEl = document.getElementById('auth-alert');
                    if (alertEl) {
                        alertEl.innerHTML = `Account is not verified. <a href="verify-otp.html?email=${encodeURIComponent(email)}" class="auth-link">Verify email now</a>`;
                        alertEl.className = 'auth-alert visible error';
                    } else {
                        showAlert(message);
                    }
                } else {
                    showAlert(message);
                }
                if (submitBtn) {
                    submitBtn.disabled = false;
                    submitBtn.textContent = 'Sign In';
                }
                return;
            }

            // Confirm the session cookie was stored and cache the user profile.
            const user = await api.fetchCurrentUser({ public: true });
            if (!user) {
                showAlert('Sign in succeeded, but the session cookie could not be verified.');
                if (submitBtn) {
                    submitBtn.disabled = false;
                    submitBtn.textContent = 'Sign In';
                }
                return;
            }

            showAlert('Sign in successful! Redirecting...', 'success');
            setTimeout(() => {
                window.location.href = 'index.html';
            }, 600);
        });
    }

    // 2. Handle Registration Form
    const registerForm = document.getElementById('register-form');
    if (registerForm) {
        registerForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            clearAlert();

            const nameInput = document.getElementById('register-name');
            const emailInput = document.getElementById('register-email');
            const passwordInput = document.getElementById('register-password');
            const confirmInput = document.getElementById('register-confirm-password');
            const submitBtn = registerForm.querySelector('button[type="submit"]');

            const name = nameInput ? nameInput.value.trim() : '';
            const email = emailInput ? emailInput.value.trim() : '';
            const password = passwordInput ? passwordInput.value : '';
            const confirm = confirmInput ? confirmInput.value : '';

            if (!name || !email || !password) {
                showAlert('Please fill in all fields.');
                return;
            }

            if (password.length < 8) {
                showAlert('Password must be at least 8 characters.');
                return;
            }

            if (password !== confirm) {
                showAlert('Passwords do not match.');
                return;
            }

            if (submitBtn) {
                submitBtn.disabled = true;
                submitBtn.textContent = 'Creating Account...';
            }

            const res = await api.apiFetch('/auth/register', {
                method: 'POST',
                public: true,
                body: JSON.stringify({ name, email, password })
            });

            if (!res?.ok) {
                showAlert(res?.data?.message || 'Registration failed. Please try again.');
                if (submitBtn) {
                    submitBtn.disabled = false;
                    submitBtn.textContent = 'Create Account';
                }
                return;
            }

            sessionStorage.setItem('pending_verification_email', email);

            showAlert('Registration successful! OTP sent to your email. Redirecting...', 'success');
            setTimeout(() => {
                window.location.href = `verify-otp.html?email=${encodeURIComponent(email)}`;
            }, 800);
        });
    }

    // 3. Handle OTP Verification Form
    const otpForm = document.getElementById('otp-form');
    if (otpForm) {
        const targetEmailEl = document.getElementById('otp-target-email');
        const emailFromParam = urlParams.get('email');
        const pendingEmail = emailFromParam || sessionStorage.getItem('pending_verification_email') || '';

        if (targetEmailEl && pendingEmail) {
            targetEmailEl.textContent = pendingEmail;
        }

        otpForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            clearAlert();

            const otpInput = document.getElementById('otp-input');
            const submitBtn = otpForm.querySelector('button[type="submit"]');
            const otpVal = otpInput ? otpInput.value.trim() : '';

            if (!pendingEmail) {
                showAlert('Missing registration email. Please start from the registration page.');
                return;
            }

            if (!otpVal || otpVal.length < 4) {
                showAlert('Please enter the verification code sent to your email.');
                return;
            }

            if (submitBtn) {
                submitBtn.disabled = true;
                submitBtn.textContent = 'Verifying Code...';
            }

            const res = await api.apiFetch('/auth/verify-email', {
                method: 'POST',
                public: true,
                body: JSON.stringify({ email: pendingEmail, otp: otpVal })
            });

            if (!res?.ok) {
                showAlert(res?.data?.message || 'Invalid or expired verification code.');
                if (submitBtn) {
                    submitBtn.disabled = false;
                    submitBtn.textContent = 'Verify & Continue';
                }
                return;
            }

            sessionStorage.removeItem('pending_verification_email');

            showAlert('Email verified successfully! Redirecting to sign in...', 'success');
            setTimeout(() => {
                window.location.href = 'login.html?verified=true';
            }, 800);
        });

        const resendBtn = document.getElementById('resend-otp-btn');
        if (resendBtn) {
            resendBtn.addEventListener('click', async () => {
                clearAlert();

                if (!pendingEmail) {
                    showAlert('Missing registration email. Please return to the registration page.');
                    return;
                }

                resendBtn.disabled = true;
                const originalText = resendBtn.textContent;
                resendBtn.textContent = 'Sending...';

                const res = await api.apiFetch('/auth/verify-email/send', {
                    method: 'POST',
                    public: true,
                    body: JSON.stringify({ email: pendingEmail })
                });

                if (!res?.ok) {
                    showAlert(res?.data?.message || 'Failed to resend code. Please try again.');
                } else {
                    showAlert(`A new verification code has been sent to ${pendingEmail}.`, 'success');
                }

                setTimeout(() => {
                    resendBtn.disabled = false;
                    resendBtn.textContent = originalText;
                }, 3000);
            });
        }
    }

    // 4. Handle Forgot Password Form
    const forgotForm = document.getElementById('forgot-form');
    if (forgotForm) {
        forgotForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            clearAlert();

            const emailInput = document.getElementById('forgot-email');
            const submitBtn = forgotForm.querySelector('button[type="submit"]');
            const email = emailInput ? emailInput.value.trim() : '';

            if (!email) {
                showAlert('Please enter your email address.');
                return;
            }

            if (submitBtn) {
                submitBtn.disabled = true;
                submitBtn.textContent = 'Sending Code...';
            }

            const res = await api.apiFetch('/auth/password/forgot', {
                method: 'POST',
                public: true,
                body: JSON.stringify({ email })
            });

            if (!res?.ok) {
                showAlert(res?.data?.message || 'Failed to send reset code. Please check your email.');
                if (submitBtn) {
                    submitBtn.disabled = false;
                    submitBtn.textContent = 'Send Reset Code';
                }
                return;
            }

            sessionStorage.setItem('pending_reset_email', email);

            showAlert('Verification code sent! Redirecting to password reset...', 'success');
            setTimeout(() => {
                window.location.href = `reset-password.html?email=${encodeURIComponent(email)}`;
            }, 800);
        });
    }

    // 5. Handle Reset Password Form
    const resetPasswordForm = document.getElementById('reset-password-form');
    if (resetPasswordForm) {
        const resetTargetEmailEl = document.getElementById('reset-target-email');
        const emailFromParam = urlParams.get('email');
        const resetEmail = emailFromParam || sessionStorage.getItem('pending_reset_email') || '';

        if (resetTargetEmailEl && resetEmail) {
            resetTargetEmailEl.textContent = resetEmail;
        }

        resetPasswordForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            clearAlert();

            const otpInput = document.getElementById('reset-otp-input');
            const newPasswordInput = document.getElementById('reset-new-password');
            const confirmPasswordInput = document.getElementById('reset-confirm-password');
            const submitBtn = resetPasswordForm.querySelector('button[type="submit"]');

            const otp = otpInput ? otpInput.value.trim() : '';
            const newPassword = newPasswordInput ? newPasswordInput.value : '';
            const confirmPassword = confirmPasswordInput ? confirmPasswordInput.value : '';

            if (!resetEmail) {
                showAlert('Missing reset email. Please start from the forgot password page.');
                return;
            }

            if (!otp || !newPassword || !confirmPassword) {
                showAlert('Please fill in all fields.');
                return;
            }

            if (otp.length < 4) {
                showAlert('Please enter a valid verification code.');
                return;
            }

            if (newPassword.length < 8) {
                showAlert('New password must be at least 8 characters.');
                return;
            }

            if (newPassword !== confirmPassword) {
                showAlert('Passwords do not match.');
                return;
            }

            if (submitBtn) {
                submitBtn.disabled = true;
                submitBtn.textContent = 'Resetting Password...';
            }

            const res = await api.apiFetch('/auth/password/reset', {
                method: 'POST',
                public: true,
                body: JSON.stringify({
                    email: resetEmail,
                    otp,
                    password: newPassword
                })
            });

            if (!res?.ok) {
                showAlert(res?.data?.message || 'Invalid or expired verification code.');
                if (submitBtn) {
                    submitBtn.disabled = false;
                    submitBtn.textContent = 'Reset Password';
                }
                return;
            }

            sessionStorage.removeItem('pending_reset_email');

            showAlert('Password reset successfully! Redirecting to sign in...', 'success');
            setTimeout(() => {
                window.location.href = 'login.html?reset=true';
            }, 800);
        });

        const resendResetBtn = document.getElementById('resend-reset-otp-btn');
        if (resendResetBtn) {
            resendResetBtn.addEventListener('click', async () => {
                clearAlert();

                if (!resetEmail) {
                    showAlert('Missing reset email. Please return to the forgot password page.');
                    return;
                }

                resendResetBtn.disabled = true;
                const originalText = resendResetBtn.textContent;
                resendResetBtn.textContent = 'Sending...';

                const res = await api.apiFetch('/auth/password/forgot', {
                    method: 'POST',
                    public: true,
                    body: JSON.stringify({ email: resetEmail })
                });

                if (!res?.ok) {
                    showAlert(res?.data?.message || 'Failed to resend code. Please try again.');
                } else {
                    showAlert(`A new password reset code has been sent to ${resetEmail}.`, 'success');
                }

                setTimeout(() => {
                    resendResetBtn.disabled = false;
                    resendResetBtn.textContent = originalText;
                }, 3000);
            });
        }
    }
});
