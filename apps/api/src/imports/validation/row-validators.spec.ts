import { createValidationCatalog } from '../import.types';
import {
    validateCustomerRow,
    validateOrderItemRow,
    validateOrderRow,
    validateReviewRow,
} from './row-validators';

describe('row validators', () => {
    it('rejects a duplicate customer identifier', () => {
        const catalog = createValidationCatalog();
        const row = {
            customer_id: 'c1',
            customer_unique_id: 'u1',
            customer_zip_code_prefix: '01037',
            customer_city: 'sao paulo',
            customer_state: 'SP',
        };

        expect(validateCustomerRow(row, 2, catalog).rejected).toBe(false);
        const duplicate = validateCustomerRow(row, 3, catalog);
        expect(duplicate.rejected).toBe(true);
        expect(duplicate.issues[0]?.ruleCode).toBe('DUPLICATE_KEY');
    });

    it('rejects an order whose customer is missing', () => {
        const catalog = createValidationCatalog();
        const result = validateOrderRow(
            {
                order_id: 'o1',
                customer_id: 'missing',
                order_status: 'delivered',
                order_purchase_timestamp: '2017-10-02 10:56:33',
                order_approved_at: '2017-10-02 11:07:15',
                order_delivered_carrier_date: '2017-10-04 19:55:00',
                order_delivered_customer_date: '2017-10-10 21:25:13',
                order_estimated_delivery_date: '2017-10-18 00:00:00',
            },
            2,
            catalog,
        );

        expect(result.rejected).toBe(true);
        expect(result.issues.some((issue) => issue.ruleCode === 'MISSING_PARENT')).toBe(true);
    });

    it('rejects a negative item price and accepts zero freight as a warning', () => {
        const catalog = createValidationCatalog();
        catalog.orderIds.add('o1');
        catalog.productIds.add('p1');
        catalog.sellerIds.add('s1');

        const negative = validateOrderItemRow(
            {
                order_id: 'o1',
                order_item_id: '1',
                product_id: 'p1',
                seller_id: 's1',
                shipping_limit_date: '2017-09-19 09:45:35',
                price: '-1.00',
                freight_value: '0.00',
            },
            2,
            catalog,
            new Set(),
        );
        expect(negative.rejected).toBe(true);

        const zeroFreight = validateOrderItemRow(
            {
                order_id: 'o1',
                order_item_id: '1',
                product_id: 'p1',
                seller_id: 's1',
                shipping_limit_date: '2017-09-19 09:45:35',
                price: '58.90',
                freight_value: '0.00',
            },
            3,
            catalog,
            new Set(),
        );
        expect(zeroFreight.rejected).toBe(false);
        expect(zeroFreight.issues.some((issue) => issue.ruleCode === 'ZERO_FREIGHT')).toBe(true);
    });

    it('allows the same review_id on different orders and rejects an invalid score', () => {
        const catalog = createValidationCatalog();
        catalog.orderIds.add('o1');
        catalog.orderIds.add('o2');
        const keys = new Set<string>();

        const first = validateReviewRow(
            {
                review_id: 'r1',
                order_id: 'o1',
                review_score: '5',
                review_comment_title: '',
                review_comment_message: '',
                review_creation_date: '2018-01-18 00:00:00',
                review_answer_timestamp: '2018-01-18 21:46:59',
            },
            2,
            catalog,
            keys,
        );
        const second = validateReviewRow(
            {
                review_id: 'r1',
                order_id: 'o2',
                review_score: '4',
                review_comment_title: '',
                review_comment_message: '',
                review_creation_date: '2018-01-18 00:00:00',
                review_answer_timestamp: '2018-01-18 21:46:59',
            },
            3,
            catalog,
            keys,
        );
        const invalid = validateReviewRow(
            {
                review_id: 'r2',
                order_id: 'o1',
                review_score: '9',
                review_comment_title: '',
                review_comment_message: '',
                review_creation_date: '2018-01-18 00:00:00',
                review_answer_timestamp: '2018-01-18 21:46:59',
            },
            4,
            catalog,
            keys,
        );

        expect(first.rejected).toBe(false);
        expect(second.rejected).toBe(false);
        expect(invalid.rejected).toBe(true);
    });
});
