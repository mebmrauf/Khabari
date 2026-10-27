import { requestLanguage, translateText } from '../../shared/messages.mjs';

export default function language(req, res, next) {
    req.lang = requestLanguage(req);
    res.vary('Accept-Language');
    const json = res.json.bind(res);
    res.json = body => json(body && typeof body.message === 'string'
        ? { ...body, message: translateText(body.message, req.lang) } : body);
    next();
}
