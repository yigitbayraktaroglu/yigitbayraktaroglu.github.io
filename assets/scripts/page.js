(() => {
    const today = new Date();
    const currentYear = document.getElementById('current-year');

    if (currentYear) {
        currentYear.textContent = today.getFullYear();
    }

    const motionPreference = window.matchMedia('(prefers-reduced-motion: no-preference)');
    const readingProgress = document.querySelector('.reading-progress');

    if (readingProgress) {
        const page = document.documentElement;
        let pendingFrame = null;

        function updateReadingProgress() {
            pendingFrame = null;

            if (motionPreference.matches) {
                const scrollRange = page.scrollHeight - page.clientHeight;
                const progress = scrollRange > 0 ? Math.min(1, Math.max(0, page.scrollTop / scrollRange)) : 0;
                readingProgress.style.transform = "scaleX(" + progress + ")";
            }
        }

        function scheduleProgressUpdate() {
            if (motionPreference.matches && pendingFrame === null) {
                pendingFrame = window.requestAnimationFrame(updateReadingProgress);
            }
        }

        window.addEventListener('scroll', scheduleProgressUpdate, { passive: true });
        window.addEventListener('resize', scheduleProgressUpdate);
        window.addEventListener('pageshow', scheduleProgressUpdate);
        motionPreference.addEventListener('change', scheduleProgressUpdate);
        scheduleProgressUpdate();
    }
})();
