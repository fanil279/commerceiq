import path from 'node:path';
import { forEachCsvRow, isMissing } from './csv';
import { parseTimestamp } from './infer';

export type RelationshipFinding = {
    name: string;
    left: string;
    right: string;
    leftDistinct: number;
    rightDistinct: number;
    matchedLeft: number;
    unmatchedLeft: number;
    unmatchedRight: number;
    notes: string[];
};

export type RelationshipAudit = {
    keyChecks: Record<string, unknown>;
    findings: RelationshipFinding[];
    joinRisk: Record<string, unknown>;
    kpiSupport: Record<string, unknown>;
};

function addCount(map: Map<string, number>, key: string): void {
    map.set(key, (map.get(key) ?? 0) + 1);
}

function duplicateKeyCount(map: Map<string, number>): number {
    let duplicates = 0;
    for (const count of map.values()) {
        if (count > 1) {
            duplicates += 1;
        }
    }
    return duplicates;
}

export async function analyseRelationships(rawDir: string): Promise<RelationshipAudit> {
    const customerIds = new Map<string, number>();
    const customerUniqueIds = new Map<string, number>();
    const customerZips = new Set<string>();

    await forEachCsvRow(path.join(rawDir, 'olist_customers_dataset.csv'), (row) => {
        addCount(customerIds, row.customer_id);
        addCount(customerUniqueIds, row.customer_unique_id);
        if (!isMissing(row.customer_zip_code_prefix)) {
            customerZips.add(row.customer_zip_code_prefix);
        }
    });

    const sellerIds = new Map<string, number>();
    const sellerZips = new Set<string>();
    await forEachCsvRow(path.join(rawDir, 'olist_sellers_dataset.csv'), (row) => {
        addCount(sellerIds, row.seller_id);
        if (!isMissing(row.seller_zip_code_prefix)) {
            sellerZips.add(row.seller_zip_code_prefix);
        }
    });

    const productIds = new Map<string, number>();
    const productCategories = new Map<string, number>();
    let productsMissingCategory = 0;
    await forEachCsvRow(path.join(rawDir, 'olist_products_dataset.csv'), (row) => {
        addCount(productIds, row.product_id);
        if (isMissing(row.product_category_name)) {
            productsMissingCategory += 1;
        } else {
            addCount(productCategories, row.product_category_name);
        }
    });

    const translatedCategories = new Map<string, number>();
    await forEachCsvRow(path.join(rawDir, 'product_category_name_translation.csv'), (row) => {
        addCount(translatedCategories, row.product_category_name);
    });

    const geoZips = new Map<string, number>();
    const geoCitiesByZip = new Map<string, Set<string>>();
    await forEachCsvRow(path.join(rawDir, 'olist_geolocation_dataset.csv'), (row) => {
        addCount(geoZips, row.geolocation_zip_code_prefix);
        const cities = geoCitiesByZip.get(row.geolocation_zip_code_prefix) ?? new Set<string>();
        cities.add(`${row.geolocation_city}|${row.geolocation_state}`);
        geoCitiesByZip.set(row.geolocation_zip_code_prefix, cities);
    });

    const orderIds = new Map<string, number>();
    const orderCustomerIds = new Map<string, number>();
    const orderStatus = new Map<string, number>();
    const ordersById = new Map<
        string,
        {
            status: string;
            purchase: string;
            approved: string;
            carrier: string;
            delivered: string;
            estimated: string;
        }
    >();

    await forEachCsvRow(path.join(rawDir, 'olist_orders_dataset.csv'), (row) => {
        addCount(orderIds, row.order_id);
        addCount(orderCustomerIds, row.customer_id);
        addCount(orderStatus, row.order_status);
        ordersById.set(row.order_id, {
            status: row.order_status,
            purchase: row.order_purchase_timestamp,
            approved: row.order_approved_at,
            carrier: row.order_delivered_carrier_date,
            delivered: row.order_delivered_customer_date,
            estimated: row.order_estimated_delivery_date,
        });
    });

    const itemOrderIds = new Map<string, number>();
    const itemComposite = new Map<string, number>();
    const itemProductIds = new Set<string>();
    const itemSellerIds = new Set<string>();
    const sellersPerOrder = new Map<string, Set<string>>();
    let itemPriceSum = 0;
    let itemFreightSum = 0;
    let negativePrice = 0;
    let negativeFreight = 0;
    let zeroPrice = 0;

    await forEachCsvRow(path.join(rawDir, 'olist_order_items_dataset.csv'), (row) => {
        addCount(itemOrderIds, row.order_id);
        addCount(itemComposite, `${row.order_id}|${row.order_item_id}`);
        itemProductIds.add(row.product_id);
        itemSellerIds.add(row.seller_id);
        const sellers = sellersPerOrder.get(row.order_id) ?? new Set<string>();
        sellers.add(row.seller_id);
        sellersPerOrder.set(row.order_id, sellers);

        const price = Number(row.price);
        const freight = Number(row.freight_value);
        if (!Number.isNaN(price)) {
            itemPriceSum += price;
            if (price < 0) {
                negativePrice += 1;
            }
            if (price === 0) {
                zeroPrice += 1;
            }
        }
        if (!Number.isNaN(freight)) {
            itemFreightSum += freight;
            if (freight < 0) {
                negativeFreight += 1;
            }
        }
    });

    const paymentOrderIds = new Map<string, number>();
    const paymentComposite = new Map<string, number>();
    const paymentTypes = new Map<string, number>();
    let paymentValueSum = 0;
    let negativePayment = 0;
    let zeroPayment = 0;
    let zeroInstallments = 0;

    await forEachCsvRow(path.join(rawDir, 'olist_order_payments_dataset.csv'), (row) => {
        addCount(paymentOrderIds, row.order_id);
        addCount(paymentComposite, `${row.order_id}|${row.payment_sequential}`);
        addCount(paymentTypes, row.payment_type);
        const value = Number(row.payment_value);
        if (!Number.isNaN(value)) {
            paymentValueSum += value;
            if (value < 0) {
                negativePayment += 1;
            }
            if (value === 0) {
                zeroPayment += 1;
            }
        }
        if (row.payment_installments === '0') {
            zeroInstallments += 1;
        }
    });

    const reviewIds = new Map<string, number>();
    const reviewOrderIds = new Map<string, number>();
    const reviewComposite = new Map<string, number>();
    const reviewScores = new Map<string, number>();
    let reviewsMissingTitle = 0;
    let reviewsMissingMessage = 0;
    let invalidReviewScore = 0;

    await forEachCsvRow(path.join(rawDir, 'olist_order_reviews_dataset.csv'), (row) => {
        addCount(reviewIds, row.review_id);
        addCount(reviewOrderIds, row.order_id);
        addCount(reviewComposite, `${row.review_id}|${row.order_id}`);
        addCount(reviewScores, row.review_score);
        if (isMissing(row.review_comment_title)) {
            reviewsMissingTitle += 1;
        }
        if (isMissing(row.review_comment_message)) {
            reviewsMissingMessage += 1;
        }
        const score = Number(row.review_score);
        if (!Number.isInteger(score) || score < 1 || score > 5) {
            invalidReviewScore += 1;
        }
    });

    const unmatched = (
        left: Iterable<string>,
        right: Map<string, number> | Set<string>,
    ): number => {
        let count = 0;
        for (const key of left) {
            if (!right.has(key)) {
                count += 1;
            }
        }
        return count;
    };

    const ordersWithoutCustomer = unmatched(orderCustomerIds.keys(), customerIds);
    const customersWithoutOrder = unmatched(customerIds.keys(), orderCustomerIds);
    const itemsWithoutOrder = unmatched(itemOrderIds.keys(), orderIds);
    const ordersWithoutItems = unmatched(orderIds.keys(), itemOrderIds);
    const paymentsWithoutOrder = unmatched(paymentOrderIds.keys(), orderIds);
    const ordersWithoutPayments = unmatched(orderIds.keys(), paymentOrderIds);
    const reviewsWithoutOrder = unmatched(reviewOrderIds.keys(), orderIds);
    const ordersWithoutReviews = unmatched(orderIds.keys(), reviewOrderIds);
    const itemProductsMissing = unmatched(itemProductIds, productIds);
    const productsNeverSold = unmatched(productIds.keys(), itemProductIds);
    const itemSellersMissing = unmatched(itemSellerIds, sellerIds);
    const sellersWithoutItems = unmatched(sellerIds.keys(), itemSellerIds);

    let categoriesWithoutTranslation = 0;
    const untranslatedCategoryNames: string[] = [];
    for (const category of productCategories.keys()) {
        if (!translatedCategories.has(category)) {
            categoriesWithoutTranslation += 1;
            untranslatedCategoryNames.push(category);
        }
    }

    let translationsWithoutProducts = 0;
    for (const category of translatedCategories.keys()) {
        if (!productCategories.has(category)) {
            translationsWithoutProducts += 1;
        }
    }

    let customerZipsMissingGeo = 0;
    for (const zip of customerZips) {
        if (!geoZips.has(zip)) {
            customerZipsMissingGeo += 1;
        }
    }
    let sellerZipsMissingGeo = 0;
    for (const zip of sellerZips) {
        if (!geoZips.has(zip)) {
            sellerZipsMissingGeo += 1;
        }
    }

    let zipsWithMultipleCityState = 0;
    for (const cities of geoCitiesByZip.values()) {
        if (cities.size > 1) {
            zipsWithMultipleCityState += 1;
        }
    }

    let ordersWithMultipleItems = 0;
    let maxItemsPerOrder = 0;
    for (const count of itemOrderIds.values()) {
        if (count > 1) {
            ordersWithMultipleItems += 1;
        }
        maxItemsPerOrder = Math.max(maxItemsPerOrder, count);
    }

    let ordersWithMultiplePayments = 0;
    let maxPaymentsPerOrder = 0;
    for (const count of paymentOrderIds.values()) {
        if (count > 1) {
            ordersWithMultiplePayments += 1;
        }
        maxPaymentsPerOrder = Math.max(maxPaymentsPerOrder, count);
    }

    let ordersWithMultipleReviews = 0;
    let maxReviewsPerOrder = 0;
    for (const count of reviewOrderIds.values()) {
        if (count > 1) {
            ordersWithMultipleReviews += 1;
        }
        maxReviewsPerOrder = Math.max(maxReviewsPerOrder, count);
    }

    let ordersWithMultipleSellers = 0;
    for (const sellers of sellersPerOrder.values()) {
        if (sellers.size > 1) {
            ordersWithMultipleSellers += 1;
        }
    }

    let deliveredOrders = 0;
    let cancelledOrders = 0;
    let deliveredMissingCustomerDate = 0;
    let deliveredMissingCarrierDate = 0;
    let deliveredWithDates = 0;
    let deliveredAfterEstimate = 0;
    let deliveredOnOrBeforeEstimate = 0;
    let deliveredBeforePurchase = 0;
    let approvedBeforePurchase = 0;
    let missingApproved = 0;
    let missingEstimated = 0;

    for (const order of ordersById.values()) {
        if (order.status === 'delivered') {
            deliveredOrders += 1;
        }
        if (order.status === 'canceled') {
            cancelledOrders += 1;
        }
        if (isMissing(order.approved)) {
            missingApproved += 1;
        }
        if (isMissing(order.estimated)) {
            missingEstimated += 1;
        }

        const purchase = parseTimestamp(order.purchase);
        const approved = isMissing(order.approved) ? null : parseTimestamp(order.approved);
        const delivered = isMissing(order.delivered) ? null : parseTimestamp(order.delivered);
        const estimated = isMissing(order.estimated) ? null : parseTimestamp(order.estimated);

        if (purchase && approved && approved < purchase) {
            approvedBeforePurchase += 1;
        }

        if (order.status === 'delivered') {
            if (!delivered) {
                deliveredMissingCustomerDate += 1;
            }
            if (isMissing(order.carrier)) {
                deliveredMissingCarrierDate += 1;
            }
            if (purchase && delivered && estimated) {
                deliveredWithDates += 1;
                if (delivered < purchase) {
                    deliveredBeforePurchase += 1;
                }
                if (delivered > estimated) {
                    deliveredAfterEstimate += 1;
                } else {
                    deliveredOnOrBeforeEstimate += 1;
                }
            }
        }
    }

    const findings: RelationshipFinding[] = [
        {
            name: 'orders.customer_id -> customers.customer_id',
            left: 'olist_orders_dataset.customer_id',
            right: 'olist_customers_dataset.customer_id',
            leftDistinct: orderCustomerIds.size,
            rightDistinct: customerIds.size,
            matchedLeft: orderCustomerIds.size - ordersWithoutCustomer,
            unmatchedLeft: ordersWithoutCustomer,
            unmatchedRight: customersWithoutOrder,
            notes: [
                'customers.customer_id is unique in the inspected file.',
                'orders.customer_id is unique in the inspected file, so each order maps to one customer row.',
            ],
        },
        {
            name: 'order_items.order_id -> orders.order_id',
            left: 'olist_order_items_dataset.order_id',
            right: 'olist_orders_dataset.order_id',
            leftDistinct: itemOrderIds.size,
            rightDistinct: orderIds.size,
            matchedLeft: itemOrderIds.size - itemsWithoutOrder,
            unmatchedLeft: itemsWithoutOrder,
            unmatchedRight: ordersWithoutItems,
            notes: ['One order can have many items.'],
        },
        {
            name: 'order_payments.order_id -> orders.order_id',
            left: 'olist_order_payments_dataset.order_id',
            right: 'olist_orders_dataset.order_id',
            leftDistinct: paymentOrderIds.size,
            rightDistinct: orderIds.size,
            matchedLeft: paymentOrderIds.size - paymentsWithoutOrder,
            unmatchedLeft: paymentsWithoutOrder,
            unmatchedRight: ordersWithoutPayments,
            notes: ['One order can have many payment rows.'],
        },
        {
            name: 'order_reviews.order_id -> orders.order_id',
            left: 'olist_order_reviews_dataset.order_id',
            right: 'olist_orders_dataset.order_id',
            leftDistinct: reviewOrderIds.size,
            rightDistinct: orderIds.size,
            matchedLeft: reviewOrderIds.size - reviewsWithoutOrder,
            unmatchedLeft: reviewsWithoutOrder,
            unmatchedRight: ordersWithoutReviews,
            notes: [
                'Review-to-order cardinality must be checked before averaging scores at order level.',
            ],
        },
        {
            name: 'order_items.product_id -> products.product_id',
            left: 'olist_order_items_dataset.product_id',
            right: 'olist_products_dataset.product_id',
            leftDistinct: itemProductIds.size,
            rightDistinct: productIds.size,
            matchedLeft: itemProductIds.size - itemProductsMissing,
            unmatchedLeft: itemProductsMissing,
            unmatchedRight: productsNeverSold,
            notes: ['Products with no sales are unused catalogue rows, not necessarily orphans.'],
        },
        {
            name: 'order_items.seller_id -> sellers.seller_id',
            left: 'olist_order_items_dataset.seller_id',
            right: 'olist_sellers_dataset.seller_id',
            leftDistinct: itemSellerIds.size,
            rightDistinct: sellerIds.size,
            matchedLeft: itemSellerIds.size - itemSellersMissing,
            unmatchedLeft: itemSellersMissing,
            unmatchedRight: sellersWithoutItems,
            notes: [
                'Seller performance must be calculated from order items, not from orders alone.',
            ],
        },
        {
            name: 'products.product_category_name -> translation.product_category_name',
            left: 'olist_products_dataset.product_category_name',
            right: 'product_category_name_translation.product_category_name',
            leftDistinct: productCategories.size,
            rightDistinct: translatedCategories.size,
            matchedLeft: productCategories.size - categoriesWithoutTranslation,
            unmatchedLeft: categoriesWithoutTranslation,
            unmatchedRight: translationsWithoutProducts,
            notes: [
                `Products missing category: ${productsMissingCategory}.`,
                `Untranslated category names: ${untranslatedCategoryNames.join(', ') || 'none'}.`,
            ],
        },
        {
            name: 'customers.customer_zip_code_prefix -> geolocation.geolocation_zip_code_prefix',
            left: 'olist_customers_dataset.customer_zip_code_prefix',
            right: 'olist_geolocation_dataset.geolocation_zip_code_prefix',
            leftDistinct: customerZips.size,
            rightDistinct: geoZips.size,
            matchedLeft: customerZips.size - customerZipsMissingGeo,
            unmatchedLeft: customerZipsMissingGeo,
            unmatchedRight: 0,
            notes: [
                'Geolocation is not unique by zip prefix.',
                `Zip prefixes with more than one city/state pair: ${zipsWithMultipleCityState}.`,
            ],
        },
        {
            name: 'sellers.seller_zip_code_prefix -> geolocation.geolocation_zip_code_prefix',
            left: 'olist_sellers_dataset.seller_zip_code_prefix',
            right: 'olist_geolocation_dataset.geolocation_zip_code_prefix',
            leftDistinct: sellerZips.size,
            rightDistinct: geoZips.size,
            matchedLeft: sellerZips.size - sellerZipsMissingGeo,
            unmatchedLeft: sellerZipsMissingGeo,
            unmatchedRight: 0,
            notes: [
                'Seller geolocation joins have the same zip-prefix grain problem as customers.',
            ],
        },
    ];

    return {
        keyChecks: {
            customers: {
                rows: [...customerIds.values()].reduce((sum, count) => sum + count, 0),
                distinctCustomerId: customerIds.size,
                duplicateCustomerId: duplicateKeyCount(customerIds),
                distinctCustomerUniqueId: customerUniqueIds.size,
                customerUniqueIdDuplicates: duplicateKeyCount(customerUniqueIds),
            },
            sellers: {
                distinctSellerId: sellerIds.size,
                duplicateSellerId: duplicateKeyCount(sellerIds),
            },
            products: {
                distinctProductId: productIds.size,
                duplicateProductId: duplicateKeyCount(productIds),
                missingCategory: productsMissingCategory,
            },
            orders: {
                distinctOrderId: orderIds.size,
                duplicateOrderId: duplicateKeyCount(orderIds),
                distinctCustomerId: orderCustomerIds.size,
                duplicateCustomerId: duplicateKeyCount(orderCustomerIds),
                statusCounts: Object.fromEntries(orderStatus),
            },
            orderItems: {
                distinctOrderId: itemOrderIds.size,
                duplicateCompositeKey: duplicateKeyCount(itemComposite),
                negativePrice,
                zeroPrice,
                negativeFreight,
                itemPriceSum: Number(itemPriceSum.toFixed(2)),
                itemFreightSum: Number(itemFreightSum.toFixed(2)),
            },
            payments: {
                distinctOrderId: paymentOrderIds.size,
                duplicateCompositeKey: duplicateKeyCount(paymentComposite),
                paymentTypes: Object.fromEntries(paymentTypes),
                paymentValueSum: Number(paymentValueSum.toFixed(2)),
                negativePayment,
                zeroPayment,
                zeroInstallments,
            },
            reviews: {
                distinctReviewId: reviewIds.size,
                duplicateReviewId: duplicateKeyCount(reviewIds),
                distinctOrderId: reviewOrderIds.size,
                duplicateCompositeKey: duplicateKeyCount(reviewComposite),
                scoreCounts: Object.fromEntries(reviewScores),
                missingTitle: reviewsMissingTitle,
                missingMessage: reviewsMissingMessage,
                invalidReviewScore,
            },
            geolocation: {
                distinctZip: geoZips.size,
                duplicateZipPrefixes: duplicateKeyCount(geoZips),
                zipsWithMultipleCityState,
            },
            translation: {
                distinctCategory: translatedCategories.size,
                duplicateCategory: duplicateKeyCount(translatedCategories),
            },
        },
        findings,
        joinRisk: {
            ordersWithMultipleItems,
            maxItemsPerOrder,
            ordersWithMultiplePayments,
            maxPaymentsPerOrder,
            ordersWithMultipleReviews,
            maxReviewsPerOrder,
            ordersWithMultipleSellers,
            warning:
                'Joining items, payments and reviews in one query multiplies rows and duplicates totals unless each grain is aggregated first.',
        },
        kpiSupport: {
            totalOrders: orderIds.size,
            deliveredOrders,
            cancelledOrders,
            orderStatusCounts: Object.fromEntries(orderStatus),
            deliveredMissingCustomerDate,
            deliveredMissingCarrierDate,
            deliveredWithPurchaseDeliveryAndEstimate: deliveredWithDates,
            deliveredAfterEstimate,
            deliveredOnOrBeforeEstimate,
            deliveredBeforePurchase,
            approvedBeforePurchase,
            missingApproved,
            missingEstimated,
            itemPriceSum: Number(itemPriceSum.toFixed(2)),
            itemFreightSum: Number(itemFreightSum.toFixed(2)),
            paymentValueSum: Number(paymentValueSum.toFixed(2)),
        },
    };
}
