import request from 'supertest';
import { jest } from '@jest/globals';
import { readFileSync, readdirSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import ts from '../../frontend/node_modules/typescript/lib/typescript.js';
import { messages, translateText } from '../../shared/messages.mjs';
import app from '../app.js';
import { sendEmail } from '../utils/mailer.js';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
// Load the actual frontend dictionaries and translator without mounting React or a browser.
const modules = new Map();
function loadTS(file) {
    if (modules.has(file)) return modules.get(file);
    const module = { exports: {} };
    modules.set(file, module.exports);
    const source = ts.transpileModule(readFileSync(file, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
    const require = specifier => {
        if (specifier === 'react' || specifier.includes('LanguageContext')) return {};
        return loadTS(resolve(dirname(file), specifier + '.ts'));
    };
    vm.runInNewContext('(function(require, module, exports) {' + source + '\n})')(require, module, module.exports);
    return module.exports;
}

describe('Translation coverage', () => {
    it('has unique keys, matching Bangla keys and matching placeholders in every frontend area', () => {
        const keys = new Set();
        for (const file of readdirSync(resolve(root, 'frontend/src/i18n')).filter(file => file !== 'index.ts')) {
            const { en, bn } = loadTS(resolve(root, 'frontend/src/i18n', file));
            expect(Object.keys(bn).sort()).toEqual(Object.keys(en).sort());
            for (const key of Object.keys(en)) {
                expect(keys.has(key)).toBe(false);
                keys.add(key);
                expect((bn[key].match(/\{\w+\}/g) || []).sort()).toEqual((en[key].match(/\{\w+\}/g) || []).sort());
            }
        }
        expect(keys.size).toBeGreaterThan(1000);
    });
    it('preserves an intentionally empty Bangla prefix rather than falling back to English', () => {
        const { translate } = loadTS(resolve(root, 'frontend/src/i18n/index.ts'));
        expect(translate('bn', 'profile.noSavedStart')).toBe('');
        expect(translate('en', 'profile.noSavedStart')).toBe('Save recipes from the');
        expect(translate('bn', 'shopCard.kmAway', {km: 1.2})).toBe('১.২ কিমি দূরে'); // numbers in Bangla text use Bangla digits
    });
    it('has matching placeholders for shared admin, email and API messages', () => {
        for (const [en, bn] of Object.entries(messages)) expect((bn.match(/\{\w+\}/g) || []).sort()).toEqual((en.match(/\{\w+\}/g) || []).sort());
    });
    it('translates historical notifications and statuses while preserving names, amounts and IDs', () => {
        expect(translateText('Your order #ABC123 is now: Out for Delivery', 'bn')).toBe('আপনার #ABC123 অর্ডার এখন: পথে আছে।');
        expect(translateText('Karim accepted your order #ABC123.', 'bn')).toBe('Karim আপনার #ABC123 অর্ডার গ্রহণ করেছে।');
        expect(translateText('A new code was sent to a+$&@example.com', 'bn')).toContain('a+$&@example.com');
        expect(translateText('Unrelated user content', 'bn')).toBe('Unrelated user content');
        expect(translateText('Your order #A was delivered. Enjoy!', 'en')).toBe('Your order #A was delivered. Enjoy!');
    });
    it('covers every literal application error and success message in the API', () => {
        for (const folder of ['controllers', 'middleware', 'utils']) {
            for (const file of readdirSync(resolve(root, 'backend', folder)).filter(file => file.endsWith('.js'))) {
                const source = ts.createSourceFile(file, readFileSync(resolve(root, 'backend', folder, file), 'utf8'), ts.ScriptTarget.Latest, true);
                const check = node => {
                    if (!node) return;
                    if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) {
                        if (/[A-Za-z]{2}/.test(node.text)) expect(translateText(node.text, 'bn')).not.toBe(node.text);
                    } else if (ts.isConditionalExpression(node)) { check(node.whenTrue); check(node.whenFalse); }
                };
                const visit = node => {
                    if (ts.isNewExpression(node) && node.expression.getText(source) === 'HttpError') check(node.arguments?.[1]);
                    if (ts.isPropertyAssignment(node) && node.name.getText(source) === 'message') check(node.initializer);
                    ts.forEachChild(node, visit);
                };
                visit(source);
            }
        }
    });
});

describe('API language negotiation', () => {
    it('keeps the existing English default', async () => {
        const res = await request(app).get('/api/user/profile');
        expect(res.status).toBe(401);
        expect(res.body.message).toBe('Not authorized, please log in');
    });
    it('localizes auth failures and varies responses by language', async () => {
        const res = await request(app).get('/api/user/profile').set('Accept-Language', 'bn-BD,bn;q=0.9');
        expect(res.status).toBe(401);
        expect(res.body.message).toBe('অনুগ্রহ করে লগইন করুন।');
        expect(res.headers.vary).toContain('Accept-Language');
    });
    it('keeps field validation useful in Bangla', async () => {
        const res = await request(app).post('/api/user/register').set('Accept-Language', 'bn').send({name:'Demo',email:'demo@example.com',password:'123'});
        expect(res.status).toBe(400);
        expect(res.body.message).toContain('পাসওয়ার্ড');
        expect(res.body.message).toContain('8');
        expect(res.body.errors[0].path).toBe('password');
    });
    it('localizes default Zod type failures and malformed JSON', async () => {
        const invalid = await request(app).post('/api/user/login').set('Accept-Language', 'bn').send({email: 123,password:'demo12345'});
        expect(invalid.status).toBe(400);
        expect(invalid.body.message).toMatch(/[\u0980-\u09ff]/);
        const badJSON = await request(app).post('/api/user/login').set('Accept-Language', 'bn').set('Content-Type','application/json').send('{bad');
        expect(badJSON.status).toBe(400);
        expect(badJSON.body.message).toContain('JSON');
        expect(badJSON.body.message).toMatch(/[\u0980-\u09ff]/);
    });
});

describe('Email language', () => {
    it('localizes Bangla email content without sending a real email and escapes interpolated names', async () => {
        const oldKey = process.env.RESEND_API_KEY;
        const oldFrom = process.env.EMAIL_FROM;
        const fetchMock = jest.spyOn(globalThis, 'fetch').mockResolvedValue({ok:true});
        process.env.RESEND_API_KEY = 'test-key';
        process.env.EMAIL_FROM = 'demo@example.com';
        try {
            await sendEmail({to:'demo@example.com',lang:'bn',subject:'123456 is your Khabari verification code',heading:'Verify your email',lines:['Hi <Demo>, use this code to verify your email address. It expires in 15 minutes.'],highlight:'123456',action:{label:'View order',url:'http://localhost:3000/orders'}});
            const body = JSON.parse(fetchMock.mock.calls[0][1].body);
            expect(body.subject).toContain('যাচাইকরণ কোড');
            expect(body.html).toContain('lang="bn"');
            expect(body.html).toContain('&lt;Demo&gt;');
            expect(body.html).toContain('অর্ডার দেখুন');
            expect(body.html).not.toContain('You received this email');
        } finally {
            fetchMock.mockRestore();
            if (oldKey === undefined) delete process.env.RESEND_API_KEY; else process.env.RESEND_API_KEY = oldKey;
            if (oldFrom === undefined) delete process.env.EMAIL_FROM; else process.env.EMAIL_FROM = oldFrom;
        }
    });
});
