import crypto from 'crypto';

const round2 = (value) => Math.round(value * 100) / 100;

// Short code members type to join; no 0/O or 1/I so it is easy to read out
const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const generateInviteCode = () =>
    Array.from(crypto.randomBytes(6), byte => CODE_ALPHABET[byte % CODE_ALPHABET.length]).join('');

// Splits a month's costs.
// - Bazar is shared by meals: meal rate = total bazar / total meals.
// - Shared costs are split equally between the members who are active.
// - A member is credited with their deposits and anything they paid from their own pocket.
// balance > 0: the mess owes the member; balance < 0: the member owes the mess.
// The balances add up to the cash left in the fund (deposits minus what the fund paid).
export const splitMonth = ({ members, meals, entries }) => {
    const ids = members.map(m => String(m._id));
    const activeIds = members.filter(m => m.active).map(m => String(m._id));

    const mealsBy = Object.fromEntries(ids.map(id => [id, 0]));
    for (const meal of meals) {
        const id = String(meal.member);
        if (id in mealsBy) mealsBy[id] += meal.count;
    }

    const paidBy = Object.fromEntries(ids.map(id => [id, 0]));
    let totalBazar = 0;
    let totalShared = 0;
    let totalDeposits = 0;
    let fundSpent = 0;
    for (const entry of entries) {
        const payer = entry.paidBy ? String(entry.paidBy) : null;
        if (entry.kind === 'deposit') {
            totalDeposits += entry.amount;
            if (payer && payer in paidBy) paidBy[payer] += entry.amount;
            continue;
        }
        if (entry.kind === 'bazar') totalBazar += entry.amount;
        else totalShared += entry.amount;
        if (payer && payer in paidBy) paidBy[payer] += entry.amount;
        else fundSpent += entry.amount;
    }

    const totalMeals = Object.values(mealsBy).reduce((sum, n) => sum + n, 0);
    const mealRate = totalMeals > 0 ? totalBazar / totalMeals : 0;
    const sharedEach = activeIds.length > 0 ? totalShared / activeIds.length : 0;

    const rows = members.map(member => {
        const id = String(member._id);
        const mealCost = mealsBy[id] * mealRate;
        const sharedCost = member.active ? sharedEach : 0;
        const cost = mealCost + sharedCost;
        return {
            memberId: id,
            name: member.name,
            active: member.active,
            meals: mealsBy[id],
            mealCost: round2(mealCost),
            sharedCost: round2(sharedCost),
            cost: round2(cost),
            paid: round2(paidBy[id]),
            balance: round2(paidBy[id] - cost),
        };
    });

    return {
        totalBazar: round2(totalBazar),
        totalShared: round2(totalShared),
        totalDeposits: round2(totalDeposits),
        totalMeals,
        mealRate: round2(mealRate),
        sharedEach: round2(sharedEach),
        fundCash: round2(totalDeposits - fundSpent),
        // Bazar with no meals counted yet can't be split; the page warns about it
        unsplitBazar: totalMeals === 0 ? round2(totalBazar) : 0,
        members: rows,
    };
};
