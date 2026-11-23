/**
 * Minimal TODO - Client-side Auth Flow (Phase 1: Mock/UI Flow)
 */

document.addEventListener('DOMContentLoaded', () => {
    // Theme Management
    const themeToggle = document.getElementById('theme-toggle');
    const sunIcon = themeToggle ? themeToggle.querySelector('.sun-icon') : null;
    const moonIcon = themeToggle ? themeToggle.querySelector('.moon-icon') : null;
    let isDarkMode = localStorage.getItem('theme') === 'dark';

    const updateTheme = () => {
        if (isDarkMode) {
            document.body.classList.add('dark-mode');
            document.body.classList.remove('light-mode');
            if (sunIcon) sunIcon.style.display = 'none';
            if (moonIcon) moonIcon.style.display = 'block';
        } else {
            document.body.classList.add('light-mode');
            document.body.classList.remove('dark-mode');
            if (sunIcon) sunIcon.style.display = 'block';
            if (moonIcon) moonIcon.style.display = 'none';
        }
        localStorage.setItem('theme', isDarkMode ? 'dark' : 'light');
    };

    updateTheme();

    if (themeToggle) {
        themeToggle.addEventListener('click', () => {
            isDarkMode = !isDarkMode;
            updateTheme();
        });
    }

    // Helper: Show Alert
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
    }

    // Backend API Base URL
    const API_BASE_URL = 'http://127.0.0.1:4001/api/v1';

    // Handle Login Page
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

            try {
                const response = await fetch(`${API_BASE_URL}/auth/login`, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                    },
                    body: JSON.stringify({
                        username: email,
                        password: password,
                    }),
                });

                const data = await response.json().catch(() => null);

                if (!response.ok) {
                    const message = data?.message || 'Invalid username or password.';
                    if (message.toLowerCase().includes('not verified')) {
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

                const accessToken = data?.data?.accessToken;
                if (!accessToken) {
                    showAlert('Authentication failed: no access token received.');
                    if (submitBtn) {
                        submitBtn.disabled = false;
                        submitBtn.textContent = 'Sign In';
                    }
                    return;
                }

                localStorage.setItem('auth_token', accessToken);

                // Fetch user profile from backend
                try {
                    const meRes = await fetch(`${API_BASE_URL}/auth/user/me`, {
                        headers: {
                            'Authorization': `Bearer ${accessToken}`,
                        },
                    });
                    const meData = await meRes.json().catch(() => null);
                    if (meRes.ok && meData?.data) {
                        localStorage.setItem('auth_user', JSON.stringify(meData.data));
                        localStorage.setItem('auth_session', JSON.stringify({
                            email: meData.data.username || email,
                            token: accessToken,
                            verified: meData.data.verified ?? true,
                            provider: meData.data.provider || 'up-auth',
                        }));
                    }
                } catch (_) {
                    localStorage.setItem('auth_session', JSON.stringify({
                        email: email,
                        token: accessToken,
                        verified: true,
                        provider: 'up-auth',
                    }));
                }

                showAlert('Sign in successful! Redirecting...', 'success');

                setTimeout(() => {
                    window.location.href = 'index.html';
                }, 600);
            } catch (err) {
                showAlert('Unable to connect to the backend server. Please verify it is running.');
                if (submitBtn) {
                    submitBtn.disabled = false;
                    submitBtn.textContent = 'Sign In';
                }
            }
        });
    }

    // Handle Registration Page
    const registerForm = document.getElementById('register-form');
    if (registerForm) {
        registerForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            clearAlert();

            const emailInput = document.getElementById('register-email');
            const passwordInput = document.getElementById('register-password');
            const confirmInput = document.getElementById('register-confirm-password');
            const submitBtn = registerForm.querySelector('button[type="submit"]');

            const email = emailInput ? emailInput.value.trim() : '';
            const password = passwordInput ? passwordInput.value : '';
            const confirm = confirmInput ? confirmInput.value : '';

            if (!email || !password) {
                showAlert('Please fill in all fields.');
                return;
            }

            if (password.length < 6) {
                showAlert('Password must be at least 6 characters.');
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

            try {
                const response = await fetch(`${API_BASE_URL}/auth/register`, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                    },
                    body: JSON.stringify({
                        username: email,
                        password: password,
                    }),
                });

                const data = await response.json().catch(() => null);

                if (!response.ok) {
                    const errorMsg = data?.message || 'Registration failed. Please try again.';
                    showAlert(errorMsg);
                    if (submitBtn) {
                        submitBtn.disabled = false;
                        submitBtn.textContent = 'Create Account';
                    }
                    return;
                }

                // Store pending registration details for OTP verification
                const ulid = data?.data?.ulid;
                if (ulid) {
                    sessionStorage.setItem('pending_verification_ulid', ulid);
                }
                sessionStorage.setItem('pending_verification_email', email);

                showAlert('Registration successful! OTP sent to your email. Redirecting...', 'success');

                setTimeout(() => {
                    window.location.href = `verify-otp.html?email=${encodeURIComponent(email)}`;
                }, 800);
            } catch (err) {
                showAlert('Unable to connect to the backend server. Please verify it is running.');
                if (submitBtn) {
                    submitBtn.disabled = false;
                    submitBtn.textContent = 'Create Account';
                }
            }
        });
    }

    // Handle OTP Verification Page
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

            let ulid = sessionStorage.getItem('pending_verification_ulid');
            if (!ulid) {
                showAlert('No active verification session. Click "Resend OTP" to request a new code.');
                return;
            }

            if (submitBtn) {
                submitBtn.disabled = true;
                submitBtn.textContent = 'Verifying Code...';
            }

            try {
                const response = await fetch(`${API_BASE_URL}/auth/register/verify/otp`, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                    },
                    body: JSON.stringify({
                        username: pendingEmail,
                        ulid: ulid,
                        otp: otpVal,
                    }),
                });

                const data = await response.json().catch(() => null);

                if (!response.ok) {
                    const errorMsg = data?.message || 'Invalid or expired verification code.';
                    showAlert(errorMsg);
                    if (submitBtn) {
                        submitBtn.disabled = false;
                        submitBtn.textContent = 'Verify & Continue';
                    }
                    return;
                }

                // Cleanup pending registration session data
                sessionStorage.removeItem('pending_verification_email');
                sessionStorage.removeItem('pending_verification_ulid');

                showAlert('Email verified successfully! Redirecting to sign in...', 'success');

                setTimeout(() => {
                    window.location.href = 'login.html?verified=true';
                }, 800);
            } catch (err) {
                showAlert('Unable to connect to the backend server. Please verify it is running.');
                if (submitBtn) {
                    submitBtn.disabled = false;
                    submitBtn.textContent = 'Verify & Continue';
                }
            }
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

                try {
                    const response = await fetch(`${API_BASE_URL}/auth/register/resend/otp`, {
                        method: 'POST',
                        headers: {
                            'Content-Type': 'application/json',
                        },
                        body: JSON.stringify({
                            username: pendingEmail,
                        }),
                    });

                    const data = await response.json().catch(() => null);

                    if (!response.ok) {
                        const errorMsg = data?.message || 'Failed to resend code. Please try again.';
                        showAlert(errorMsg);
                    } else {
                        const newUlid = data?.data?.ulid;
                        if (newUlid) {
                            sessionStorage.setItem('pending_verification_ulid', newUlid);
                        }
                        showAlert(`A new verification code has been sent to ${pendingEmail}.`, 'success');
                    }
                } catch (err) {
                    showAlert('Unable to connect to the backend server.');
                } finally {
                    setTimeout(() => {
                        resendBtn.disabled = false;
                        resendBtn.textContent = originalText;
                    }, 3000);
                }
            });
        }
    }

    // Handle Forgot Password Page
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

            try {
                const response = await fetch(`${API_BASE_URL}/auth/forgot-password`, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                    },
                    body: JSON.stringify({
                        username: email,
                    }),
                });

                const data = await response.json().catch(() => null);

                if (!response.ok) {
                    const errorMsg = data?.message || 'Failed to send reset code. Please check your email.';
                    showAlert(errorMsg);
                    if (submitBtn) {
                        submitBtn.disabled = false;
                        submitBtn.textContent = 'Send Reset Code';
                    }
                    return;
                }

                const ulid = data?.data?.ulid;
                if (ulid) {
                    sessionStorage.setItem('pending_reset_ulid', ulid);
                }
                sessionStorage.setItem('pending_reset_email', email);

                showAlert('Verification code sent! Redirecting to password reset...', 'success');

                setTimeout(() => {
                    window.location.href = `reset-password.html?email=${encodeURIComponent(email)}`;
                }, 800);
            } catch (err) {
                showAlert('Unable to connect to the backend server. Please verify it is running.');
                if (submitBtn) {
                    submitBtn.disabled = false;
                    submitBtn.textContent = 'Send Reset Code';
                }
            }
        });
    }

    // Handle Reset Password Page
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

            if (newPassword.length < 6) {
                showAlert('New password must be at least 6 characters.');
                return;
            }

            if (newPassword !== confirmPassword) {
                showAlert('Passwords do not match.');
                return;
            }

            let ulid = sessionStorage.getItem('pending_reset_ulid');
            if (!ulid) {
                showAlert('No active reset session. Click "Resend OTP" to request a new code.');
                return;
            }

            if (submitBtn) {
                submitBtn.disabled = true;
                submitBtn.textContent = 'Resetting Password...';
            }

            try {
                const response = await fetch(`${API_BASE_URL}/auth/forgot-password/verify/otp`, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                    },
                    body: JSON.stringify({
                        username: resetEmail,
                        ulid: ulid,
                        otp: otp,
                        newPassword: newPassword,
                    }),
                });

                const data = await response.json().catch(() => null);

                if (!response.ok) {
                    const errorMsg = data?.message || 'Invalid or expired verification code.';
                    showAlert(errorMsg);
                    if (submitBtn) {
                        submitBtn.disabled = false;
                        submitBtn.textContent = 'Reset Password';
                    }
                    return;
                }

                sessionStorage.removeItem('pending_reset_email');
                sessionStorage.removeItem('pending_reset_ulid');

                showAlert('Password reset successfully! Redirecting to sign in...', 'success');

                setTimeout(() => {
                    window.location.href = 'login.html?reset=true';
                }, 800);
            } catch (err) {
                showAlert('Unable to connect to the backend server. Please verify it is running.');
                if (submitBtn) {
                    submitBtn.disabled = false;
                    submitBtn.textContent = 'Reset Password';
                }
            }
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

                try {
                    const response = await fetch(`${API_BASE_URL}/auth/forgot-password/resend/otp`, {
                        method: 'POST',
                        headers: {
                            'Content-Type': 'application/json',
                        },
                        body: JSON.stringify({
                            username: resetEmail,
                        }),
                    });

                    const data = await response.json().catch(() => null);

                    if (!response.ok) {
                        const errorMsg = data?.message || 'Failed to resend code. Please try again.';
                        showAlert(errorMsg);
                    } else {
                        const newUlid = data?.data?.ulid;
                        if (newUlid) {
                            sessionStorage.setItem('pending_reset_ulid', newUlid);
                        }
                        showAlert(`A new password reset code has been sent to ${resetEmail}.`, 'success');
                    }
                } catch (err) {
                    showAlert('Unable to connect to the backend server.');
                } finally {
                    setTimeout(() => {
                        resendResetBtn.disabled = false;
                        resendResetBtn.textContent = originalText;
                    }, 3000);
                }
            });
        }
    }
});
