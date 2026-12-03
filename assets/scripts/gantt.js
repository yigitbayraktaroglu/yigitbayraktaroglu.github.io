(() => {
    const today = new Date();
    const motionPreference = window.matchMedia('(prefers-reduced-motion: no-preference)');

    function monthBoundary(time, inclusiveEnd = false) {
        const [year, month] = time.dateTime.split('-').map(Number);

        if (!month) {
            return year * 12 + 6;
        }

        return year * 12 + month - (inclusiveEnd ? 0 : 1);
    }

    const chart = document.querySelector('.gantt-chart');
    const careerEntries = Array.from(document.querySelectorAll('[data-gantt-label]'));

    if (chart && careerEntries.length) {
        const currentMonth = today.getFullYear() * 12 + today.getMonth();
        const daysInMonth = new Date(today.getFullYear(), today.getMonth() + 1, 0).getDate();
        const currentDate = currentMonth + (today.getDate() - 0.5) / daysInMonth;
        const periods = careerEntries.map((entry) => {
            const dateLabel = entry.querySelector('.timeline-date');
            const [startTime, endTime] = dateLabel.querySelectorAll('time');
            const start = monthBoundary(startTime);
            const end = endTime ? monthBoundary(endTime, true) : Math.max(start, currentDate);
            const elapsedEnd = endTime?.hasAttribute('data-expected')
                ? Math.min(end, Math.max(start, currentDate))
                : end;
            return {
                entry,
                dates: dateLabel.textContent.trim(),
                kind: entry.closest('.career-detail').querySelector('.career-heading').textContent.trim(),
                start,
                end,
                elapsedEnd,
            };
        }).sort((first, second) => second.start - first.start);
        const firstYear = Math.floor(Math.min(...periods.map(({ start }) => start)) / 12);
        const lastYear = Math.ceil(Math.max(...periods.map(({ end }) => end)) / 12);
        const chartStart = firstYear * 12;
        const chartLength = (lastYear - firstYear) * 12;
        const yearWidth = 100 / (lastYear - firstYear);
        const tickStep = Math.ceil((lastYear - firstYear) / 8);
        const axis = chart.querySelector('.gantt-axis');
        const rows = chart.querySelector('.gantt-rows');
        const key = chart.querySelector('.gantt-key');
        const projectedLegend = chart.querySelector('.gantt-legend-projected');

        chart.style.setProperty('--year-width', yearWidth + '%');
        chart.style.setProperty('--gantt-period-count', periods.length);
        projectedLegend.hidden = !periods.some(({ end, elapsedEnd }) => elapsedEnd < end);

        for (let year = firstYear; year < lastYear; year += tickStep) {
            const tick = document.createElement('span');
            tick.textContent = year;
            tick.style.setProperty('--tick-start', (year - firstYear) * yearWidth + '%');
            axis.append(tick);
        }

        for (const { entry, dates, kind, start, end, elapsedEnd } of periods) {
            const row = document.createElement('li');
            const link = document.createElement('a');
            const label = document.createElement('span');
            const code = document.createElement('span');
            const track = document.createElement('span');
            const keyItem = document.createElement('div');
            const keyCode = document.createElement('dt');
            const keyLabel = document.createElement('dd');

            link.className = 'gantt-row';
            link.href = '#' + entry.id;
            link.setAttribute('aria-label', [entry.dataset.ganttLabel + ' (' + entry.dataset.ganttCode + ')', kind, dates].join(', '));
            label.className = 'gantt-label';
            label.textContent = entry.dataset.ganttLabel;
            code.className = 'gantt-code';
            code.textContent = entry.dataset.ganttCode;
            track.className = 'gantt-track';
            track.setAttribute('aria-hidden', 'true');
            const segments = [
                { from: start, to: elapsedEnd, projected: false },
                { from: elapsedEnd, to: end, projected: true },
            ];

            for (const { from, to, projected } of segments) {
                if (from >= to) {
                    continue;
                }

                const bar = document.createElement('span');
                bar.className = kind === 'Education' ? 'gantt-bar gantt-bar--education' : 'gantt-bar';
                bar.classList.toggle('gantt-bar--projected', projected);
                bar.style.setProperty('--range-start', ((from - chartStart) / chartLength) * 100 + '%');
                bar.style.setProperty('--range-length', ((to - from) / chartLength) * 100 + '%');
                track.append(bar);
            }

            link.append(label, code, track);
            row.append(link);
            rows.append(row);

            keyCode.textContent = entry.dataset.ganttCode;
            keyLabel.textContent = entry.dataset.ganttLabel;
            keyItem.append(keyCode, keyLabel);
            key.append(keyItem);
        }

        if (motionPreference.matches && 'IntersectionObserver' in window) {
            chart.classList.add('is-animated');
            const observer = new IntersectionObserver(([entry]) => {
                if (entry.isIntersecting) {
                    chart.classList.add('is-visible');
                    observer.disconnect();
                }
            }, { threshold: 0.15 });

            observer.observe(chart);
        }

        chart.hidden = false;
    }
})();
