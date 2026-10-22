// Reads ?page and ?limit from the query string with sane bounds
export const getPagination = (query, { defaultLimit = 20, maxLimit = 100 } = {}) => {
    const page = Math.max(parseInt(query.page) || 1, 1);
    const limit = Math.min(Math.max(parseInt(query.limit) || defaultLimit, 1), maxLimit);
    return { page, limit, skip: (page - 1) * limit };
};

export const paginationMeta = (total, { page, limit }) => ({
    total,
    page,
    limit,
    pages: Math.ceil(total / limit),
});
