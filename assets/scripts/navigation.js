(() => {
    const menuToggle = document.querySelector('.section-menu-toggle');
    const sectionLinks = document.getElementById('section-links');

    if (menuToggle && sectionLinks) {
        const wideLayout = window.matchMedia('(min-width: 45rem)');

        function setMenuExpanded(expanded) {
            sectionLinks.hidden = !expanded;
            menuToggle.setAttribute('aria-expanded', String(expanded));
        }

        function syncMenuLayout() {
            const focusedLink = sectionLinks.contains(document.activeElement);
            const focusedToggle = document.activeElement === menuToggle;
            menuToggle.hidden = wideLayout.matches;
            setMenuExpanded(wideLayout.matches);

            if (wideLayout.matches && focusedToggle) {
                sectionLinks.querySelector('a').focus();
            } else if (!wideLayout.matches && focusedLink) {
                menuToggle.focus();
            }
        }

        menuToggle.addEventListener('click', () => setMenuExpanded(sectionLinks.hidden));
        sectionLinks.addEventListener('click', (event) => {
            if (!wideLayout.matches && event.target.closest('a')) {
                setMenuExpanded(false);
            }
        });

        menuToggle.parentElement.addEventListener('keydown', (event) => {
            if (event.key === 'Escape' && !wideLayout.matches && !sectionLinks.hidden) {
                setMenuExpanded(false);
                menuToggle.focus();
            }
        });

        wideLayout.addEventListener('change', syncMenuLayout);
        syncMenuLayout();
    }
})();
