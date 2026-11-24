/**
 * Minimal TODO - Profile Settings Manager
 */
window.TodoApp = window.TodoApp || {};

TodoApp.profile = (() => {
    const { api } = TodoApp;

    const showProfileAlert = (message, type = 'error') => {
        const alertEl = document.getElementById('profile-alert');
        if (!alertEl) return;
        alertEl.textContent = message;
        alertEl.className = `auth-alert visible ${type}`;
    };

    const clearProfileAlert = () => {
        const alertEl = document.getElementById('profile-alert');
        if (!alertEl) return;
        alertEl.textContent = '';
        alertEl.className = 'auth-alert';
    };

    const populateProfileUI = (user) => {
        const profileEmail = document.getElementById('profile-email');
        const profileUserId = document.getElementById('profile-user-id');
        const profileStatus = document.getElementById('profile-status');
        const profileProvider = document.getElementById('profile-provider');

        if (!user) return;
        const email = user.username || user.email || 'user@example.com';
        const userId = user.id ? `#${user.id}` : '-';
        const isVerified = user.verified ?? true;
        const provider = user.provider || 'up-auth';

        if (profileEmail) profileEmail.textContent = email;
        if (profileUserId) profileUserId.textContent = userId;
        if (profileStatus) {
            profileStatus.textContent = isVerified ? 'Verified' : 'Unverified';
            profileStatus.className = `profile-badge ${isVerified ? 'verified' : 'unverified'}`;
        }
        if (profileProvider) {
            profileProvider.textContent = provider === 'up-auth' ? 'Email & Password' : provider;
        }
    };

    const openProfileModal = async () => {
        clearProfileAlert();
        const authToken = api.getToken();
        if (!authToken) {
            window.location.href = 'login.html';
            return;
        }

        // Populate from cached user info first
        const cachedUser = api.getUser();
        if (cachedUser) populateProfileUI(cachedUser);

        const form = document.getElementById('profile-password-form');
        if (form) form.reset();

        const modal = document.getElementById('profile-modal-overlay');
        if (modal) modal.classList.add('active');

        // Fetch fresh profile from backend
        const res = await api.apiFetch('/auth/user/me');
        if (res?.ok && res.data?.data) {
            api.setUser(res.data.data);
            populateProfileUI(res.data.data);
        }
    };

    const closeProfileModal = () => {
        const modal = document.getElementById('profile-modal-overlay');
        if (modal) modal.classList.remove('active');
    };

    const bindProfileEvents = () => {
        const profileBtn = document.getElementById('profile-btn');
        const profileCloseBtn = document.getElementById('profile-close-btn');
        const profileModalOverlay = document.getElementById('profile-modal-overlay');
        const passwordForm = document.getElementById('profile-password-form');
        const deleteAccountBtn = document.getElementById('delete-account-btn');
        const logoutBtn = document.getElementById('logout-btn');

        if (profileBtn) profileBtn.addEventListener('click', openProfileModal);
        if (profileCloseBtn) profileCloseBtn.addEventListener('click', closeProfileModal);

        if (profileModalOverlay) {
            profileModalOverlay.addEventListener('click', (e) => {
                if (e.target === profileModalOverlay) closeProfileModal();
            });
        }

        if (passwordForm) {
            passwordForm.addEventListener('submit', async (e) => {
                e.preventDefault();
                clearProfileAlert();

                const currentPass = document.getElementById('profile-current-password')?.value;
                const newPass = document.getElementById('profile-new-password')?.value;
                const confirmPass = document.getElementById('profile-confirm-password')?.value;
                const submitBtn = document.getElementById('profile-password-submit-btn') || passwordForm.querySelector('button[type="submit"]');

                if (!currentPass || !newPass || !confirmPass) {
                    showProfileAlert('Please fill in all password fields.');
                    return;
                }

                if (newPass.length < 6) {
                    showProfileAlert('New password must be at least 6 characters.');
                    return;
                }

                if (newPass !== confirmPass) {
                    showProfileAlert('New passwords do not match.');
                    return;
                }

                if (submitBtn) {
                    submitBtn.disabled = true;
                    submitBtn.textContent = 'Updating...';
                }

                const res = await api.apiFetch('/auth/change-password', {
                    method: 'POST',
                    body: JSON.stringify({
                        existingPassword: currentPass,
                        newPassword: newPass,
                    }),
                });

                if (submitBtn) {
                    submitBtn.disabled = false;
                    submitBtn.textContent = 'Update Password';
                }

                if (!res?.ok) {
                    showProfileAlert(res?.data?.message || 'Failed to update password.');
                } else {
                    showProfileAlert('Password updated successfully!', 'success');
                    passwordForm.reset();
                }
            });
        }

        if (deleteAccountBtn) {
            deleteAccountBtn.addEventListener('click', async () => {
                const confirmed = window.confirm('Are you sure you want to permanently delete your account? All your tasks and folders will be deleted permanently.');
                if (!confirmed) return;

                deleteAccountBtn.disabled = true;
                deleteAccountBtn.textContent = 'Deleting...';

                const res = await api.apiFetch('/auth/user/me', {
                    method: 'DELETE',
                });

                if (!res?.ok) {
                    showProfileAlert(res?.data?.message || 'Failed to delete account.');
                    deleteAccountBtn.disabled = false;
                    deleteAccountBtn.textContent = 'Delete Account';
                } else {
                    api.clearSession();
                    window.location.href = 'login.html?deleted=true';
                }
            });
        }

        if (logoutBtn) {
            logoutBtn.addEventListener('click', () => {
                api.clearSession();
                window.location.href = 'login.html';
            });
        }
    };

    return {
        openProfileModal,
        closeProfileModal,
        bindProfileEvents
    };
})();

