// Meal plan dates are calendar days ("YYYY-MM-DD") stored as UTC midnight

export const parseDay = (day) => new Date(`${day}T00:00:00.000Z`);

export const toDayKey = (date) => new Date(date).toISOString().slice(0, 10);

export const addDays = (day, count) => {
    const date = parseDay(day);
    date.setUTCDate(date.getUTCDate() + count);
    return toDayKey(date);
};

// Today in Bangladesh: UTC would still say yesterday between midnight and 6 am in Dhaka
export const todayKey = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Dhaka' }).format(new Date());

export const dayRange = (startDay, days) => Array.from({ length: days }, (_, i) => addDays(startDay, i));
