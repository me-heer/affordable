globalThis.Affordable ??= {};
(function () {
  'use strict';

  function plural(count, unit) {
    return `${count} ${unit}${count === 1 ? '' : 's'}`;
  }

  function compact(value) {
    return value < 10 ? Math.round(value * 10) / 10 : Math.round(value);
  }

  function earnTime(amount, settings) {
    const salary = Number(settings?.salary);
    const value = Number(amount);
    const workDays = Number.isFinite(Number(settings?.workDays)) ? Math.min(31, Math.max(1, Math.round(settings.workDays))) : 22;
    const workHours = Number.isFinite(Number(settings?.workHours)) ? Math.min(24, Math.max(1, Number(settings.workHours))) : 8;

    if (!Number.isFinite(salary) || salary <= 0 || !Number.isFinite(value) || value < 0) {
      return { minutes: 0, label: '', phrase: '', percent: '', tier: 0 };
    }

    const hourlyPay = salary / (workDays * workHours);
    const minutes = (value / hourlyPay) * 60;

    let label;
    let phrase;
    if (minutes < 1) {
      label = 'under 1 min';
      phrase = 'under 1 minute of work';
    } else {
      const totalMinutes = Math.round(minutes);
      if (totalMinutes < 60) {
        label = `${totalMinutes} min`;
        phrase = `${plural(totalMinutes, 'minute')} of work`;
      } else {
        // Round hours before comparing to the work day so 7.98 h in an 8 h day reads as 1 day.
        const hours = compact(totalMinutes / 60);
        if (hours < workHours) {
          label = plural(hours, 'hour');
          phrase = `${label} of work`;
        } else {
          const days = minutes / 60 / workHours;
          const totalDays = compact(days);
          if (totalDays < workDays) {
            label = plural(totalDays, 'day');
            phrase = `${label} of work`;
          } else {
            // Round to whole days before splitting so a month never has a full month of days left over.
            const months = Math.floor(Math.round(days) / workDays);
            const remainingDays = Math.round(days) % workDays;
            const shortMonths = compact(days / workDays);
            label = shortMonths < 12 ? plural(shortMonths, 'month') : plural(compact(days / workDays / 12), 'year');
            if (shortMonths === 12 || months === 12) {
              phrase = '1 year';
            } else if (months > 12) {
              const years = Math.floor(months / 12);
              const remainingMonths = months % 12;
              phrase = plural(years, 'year');
              if (remainingMonths > 0) phrase += ` ${plural(remainingMonths, 'month')}`;
            } else {
              phrase = plural(months, 'month');
              if (remainingDays > 0) phrase += ` ${plural(remainingDays, 'day')}`;
            }
            phrase += ' of work';
          }
        }
      }
    }

    const rawPercent = (value / salary) * 100;
    let percent;
    if (rawPercent === 0) percent = '0%';
    else if (rawPercent < 0.1) percent = '<0.1%';
    else if (rawPercent < 10) percent = `${Math.round(rawPercent * 10) / 10}%`;
    else percent = `${Math.round(rawPercent)}%`;

    const fraction = Math.min(1, Math.max(0, value / salary));
    const tier = Math.round(fraction * 10);

    return { minutes, label, phrase, percent, tier };
  }

  globalThis.Affordable.earnTime = earnTime;
})();
