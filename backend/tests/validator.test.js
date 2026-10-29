import { productSchema, productUpdateSchema } from '../middleware/validator.js';

describe('product edits', () => {
    it('keep fields that were not sent', () => {
        const update = productUpdateSchema.parse({ id: '6ad9c92cc07053ffe263156f', price: 5 });
        expect(update).toEqual({ id: '6ad9c92cc07053ffe263156f', price: 5 });
    });

    it('new products still get defaults', () => {
        const product = productSchema.parse({ name: 'Rice', description: 'd', price: 5, unit: 'kg', category: 'c', subCategory: 's' });
        expect(product).toMatchObject({ nameBn: '', descriptionBn: '', bestseller: false, aliases: [] });
    });
});
