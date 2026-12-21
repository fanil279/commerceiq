import type { OlistFileName } from '@commerceiq/shared';
import type { CsvRow } from '../csv/csv-parser.service';
import {
    isNegativeDecimal,
    parseOptionalInteger,
    parseOptionalText,
    parseOptionalTimestamp,
    parseOrderStatus,
    parseRequiredDecimal,
    parseRequiredInteger,
    parseRequiredText,
    parseRequiredTimestamp,
} from '../csv/field-parsers';
import type { ImportIssueInput, ValidationCatalog } from '../import.types';

export type RowValidationResult = {
    rejected: boolean;
    issues: ImportIssueInput[];
};

function error(
    fileName: string,
    sourceRowNumber: number,
    fieldName: string | null,
    ruleCode: string,
    message: string,
): ImportIssueInput {
    return { fileName, sourceRowNumber, fieldName, severity: 'error', ruleCode, message };
}

function warning(
    fileName: string,
    sourceRowNumber: number | null,
    fieldName: string | null,
    ruleCode: string,
    message: string,
): ImportIssueInput {
    return { fileName, sourceRowNumber, fieldName, severity: 'warning', ruleCode, message };
}

function requireText(
    row: CsvRow,
    fieldName: string,
    fileName: string,
    sourceRowNumber: number,
    issues: ImportIssueInput[],
): string | null {
    const value = parseRequiredText(row[fieldName]);
    if (value === null) {
        issues.push(
            error(
                fileName,
                sourceRowNumber,
                fieldName,
                'REQUIRED_FIELD',
                `${fieldName} is required.`,
            ),
        );
    }
    return value;
}

export function validateTranslationRow(
    row: CsvRow,
    sourceRowNumber: number,
    catalog: ValidationCatalog,
): RowValidationResult {
    const fileName = 'product_category_name_translation.csv';
    const issues: ImportIssueInput[] = [];
    const category = requireText(row, 'product_category_name', fileName, sourceRowNumber, issues);
    const english = requireText(
        row,
        'product_category_name_english',
        fileName,
        sourceRowNumber,
        issues,
    );

    if (category && catalog.categoryNames.has(category)) {
        issues.push(
            error(
                fileName,
                sourceRowNumber,
                'product_category_name',
                'DUPLICATE_KEY',
                `Duplicate product_category_name ${category}.`,
            ),
        );
    }

    if (issues.some((issue) => issue.severity === 'error')) {
        return { rejected: true, issues };
    }

    catalog.categoryNames.add(category!);
    catalog.translatedCategories.add(category!);
    void english;
    return { rejected: false, issues };
}

export function validateCustomerRow(
    row: CsvRow,
    sourceRowNumber: number,
    catalog: ValidationCatalog,
): RowValidationResult {
    const fileName = 'olist_customers_dataset.csv';
    const issues: ImportIssueInput[] = [];
    const customerId = requireText(row, 'customer_id', fileName, sourceRowNumber, issues);
    requireText(row, 'customer_unique_id', fileName, sourceRowNumber, issues);
    requireText(row, 'customer_zip_code_prefix', fileName, sourceRowNumber, issues);
    requireText(row, 'customer_city', fileName, sourceRowNumber, issues);
    requireText(row, 'customer_state', fileName, sourceRowNumber, issues);

    if (customerId && catalog.customerIds.has(customerId)) {
        issues.push(
            error(
                fileName,
                sourceRowNumber,
                'customer_id',
                'DUPLICATE_KEY',
                `Duplicate customer_id ${customerId}.`,
            ),
        );
    }

    if (issues.some((issue) => issue.severity === 'error')) {
        return { rejected: true, issues };
    }

    catalog.customerIds.add(customerId!);
    return { rejected: false, issues };
}

export function validateSellerRow(
    row: CsvRow,
    sourceRowNumber: number,
    catalog: ValidationCatalog,
): RowValidationResult {
    const fileName = 'olist_sellers_dataset.csv';
    const issues: ImportIssueInput[] = [];
    const sellerId = requireText(row, 'seller_id', fileName, sourceRowNumber, issues);
    requireText(row, 'seller_zip_code_prefix', fileName, sourceRowNumber, issues);
    requireText(row, 'seller_city', fileName, sourceRowNumber, issues);
    requireText(row, 'seller_state', fileName, sourceRowNumber, issues);

    if (sellerId && catalog.sellerIds.has(sellerId)) {
        issues.push(
            error(
                fileName,
                sourceRowNumber,
                'seller_id',
                'DUPLICATE_KEY',
                `Duplicate seller_id ${sellerId}.`,
            ),
        );
    }

    if (issues.some((issue) => issue.severity === 'error')) {
        return { rejected: true, issues };
    }

    catalog.sellerIds.add(sellerId!);
    return { rejected: false, issues };
}

export function validateProductRow(
    row: CsvRow,
    sourceRowNumber: number,
    catalog: ValidationCatalog,
): RowValidationResult {
    const fileName = 'olist_products_dataset.csv';
    const issues: ImportIssueInput[] = [];
    const productId = requireText(row, 'product_id', fileName, sourceRowNumber, issues);
    const category = parseOptionalText(row.product_category_name);

    for (const fieldName of [
        'product_name_lenght',
        'product_description_lenght',
        'product_photos_qty',
        'product_weight_g',
        'product_length_cm',
        'product_height_cm',
        'product_width_cm',
    ]) {
        if (parseOptionalInteger(row[fieldName]) === undefined) {
            issues.push(
                error(
                    fileName,
                    sourceRowNumber,
                    fieldName,
                    'INVALID_INTEGER',
                    `${fieldName} must be an integer when present.`,
                ),
            );
        }
    }

    if (productId && catalog.productIds.has(productId)) {
        issues.push(
            error(
                fileName,
                sourceRowNumber,
                'product_id',
                'DUPLICATE_KEY',
                `Duplicate product_id ${productId}.`,
            ),
        );
    }

    if (issues.some((issue) => issue.severity === 'error')) {
        return { rejected: true, issues };
    }

    catalog.productIds.add(productId!);
    if (!category) {
        catalog.missingCategoryCount += 1;
        issues.push(
            warning(
                fileName,
                sourceRowNumber,
                'product_category_name',
                'MISSING_CATEGORY',
                'Product category is missing.',
            ),
        );
    } else if (!catalog.translatedCategories.has(category)) {
        issues.push(
            warning(
                fileName,
                sourceRowNumber,
                'product_category_name',
                'UNTRANSLATED_CATEGORY',
                `Category ${category} has no English translation.`,
            ),
        );
    }

    return { rejected: false, issues };
}

export function validateOrderRow(
    row: CsvRow,
    sourceRowNumber: number,
    catalog: ValidationCatalog,
): RowValidationResult {
    const fileName = 'olist_orders_dataset.csv';
    const issues: ImportIssueInput[] = [];
    const orderId = requireText(row, 'order_id', fileName, sourceRowNumber, issues);
    const customerId = requireText(row, 'customer_id', fileName, sourceRowNumber, issues);
    const status = parseOrderStatus(row.order_status);

    if (!status) {
        issues.push(
            error(
                fileName,
                sourceRowNumber,
                'order_status',
                'INVALID_STATUS',
                'order_status is missing or not a recognised source status.',
            ),
        );
    }

    if (!parseRequiredTimestamp(row.order_purchase_timestamp)) {
        issues.push(
            error(
                fileName,
                sourceRowNumber,
                'order_purchase_timestamp',
                'INVALID_TIMESTAMP',
                'order_purchase_timestamp must use YYYY-MM-DD HH:MM:SS.',
            ),
        );
    }

    if (!parseRequiredTimestamp(row.order_estimated_delivery_date)) {
        issues.push(
            error(
                fileName,
                sourceRowNumber,
                'order_estimated_delivery_date',
                'INVALID_TIMESTAMP',
                'order_estimated_delivery_date must use YYYY-MM-DD HH:MM:SS.',
            ),
        );
    }

    for (const fieldName of [
        'order_approved_at',
        'order_delivered_carrier_date',
        'order_delivered_customer_date',
    ]) {
        if (parseOptionalTimestamp(row[fieldName]) === undefined) {
            issues.push(
                error(
                    fileName,
                    sourceRowNumber,
                    fieldName,
                    'INVALID_TIMESTAMP',
                    `${fieldName} must use YYYY-MM-DD HH:MM:SS when present.`,
                ),
            );
        }
    }

    if (orderId && catalog.orderIds.has(orderId)) {
        issues.push(
            error(
                fileName,
                sourceRowNumber,
                'order_id',
                'DUPLICATE_KEY',
                `Duplicate order_id ${orderId}.`,
            ),
        );
    }

    if (customerId && catalog.orderCustomerIds.has(customerId)) {
        issues.push(
            error(
                fileName,
                sourceRowNumber,
                'customer_id',
                'CUSTOMER_ORDER_NOT_ONE_TO_ONE',
                `customer_id ${customerId} is used by more than one order.`,
            ),
        );
    }

    if (customerId && !catalog.customerIds.has(customerId)) {
        issues.push(
            error(
                fileName,
                sourceRowNumber,
                'customer_id',
                'MISSING_PARENT',
                `customer_id ${customerId} is not present in the customers file.`,
            ),
        );
    }

    if (issues.some((issue) => issue.severity === 'error')) {
        return { rejected: true, issues };
    }

    catalog.orderIds.add(orderId!);
    catalog.orderCustomerIds.add(customerId!);

    if (parseOptionalTimestamp(row.order_approved_at) === null) {
        catalog.missingApprovedCount += 1;
    }
    if (parseOptionalTimestamp(row.order_delivered_carrier_date) === null) {
        catalog.missingCarrierDateCount += 1;
    }
    if (parseOptionalTimestamp(row.order_delivered_customer_date) === null) {
        catalog.missingCustomerDateCount += 1;
    }

    return { rejected: false, issues };
}

export function validateOrderItemRow(
    row: CsvRow,
    sourceRowNumber: number,
    catalog: ValidationCatalog,
    itemKeys: Set<string>,
): RowValidationResult {
    const fileName = 'olist_order_items_dataset.csv';
    const issues: ImportIssueInput[] = [];
    const orderId = requireText(row, 'order_id', fileName, sourceRowNumber, issues);
    const productId = requireText(row, 'product_id', fileName, sourceRowNumber, issues);
    const sellerId = requireText(row, 'seller_id', fileName, sourceRowNumber, issues);
    const orderItemId = parseRequiredInteger(row.order_item_id);
    const price = parseRequiredDecimal(row.price);
    const freight = parseRequiredDecimal(row.freight_value);

    if (orderItemId === null) {
        issues.push(
            error(
                fileName,
                sourceRowNumber,
                'order_item_id',
                'INVALID_INTEGER',
                'order_item_id must be an integer.',
            ),
        );
    }

    if (!parseRequiredTimestamp(row.shipping_limit_date)) {
        issues.push(
            error(
                fileName,
                sourceRowNumber,
                'shipping_limit_date',
                'INVALID_TIMESTAMP',
                'shipping_limit_date must use YYYY-MM-DD HH:MM:SS.',
            ),
        );
    }

    if (price === null) {
        issues.push(
            error(fileName, sourceRowNumber, 'price', 'INVALID_DECIMAL', 'price must be numeric.'),
        );
    } else if (isNegativeDecimal(price)) {
        issues.push(
            error(
                fileName,
                sourceRowNumber,
                'price',
                'NEGATIVE_AMOUNT',
                'price cannot be negative.',
            ),
        );
    }

    if (freight === null) {
        issues.push(
            error(
                fileName,
                sourceRowNumber,
                'freight_value',
                'INVALID_DECIMAL',
                'freight_value must be numeric.',
            ),
        );
    } else if (isNegativeDecimal(freight)) {
        issues.push(
            error(
                fileName,
                sourceRowNumber,
                'freight_value',
                'NEGATIVE_AMOUNT',
                'freight_value cannot be negative.',
            ),
        );
    }

    if (orderId && orderItemId !== null) {
        const key = `${orderId}::${orderItemId}`;
        if (itemKeys.has(key)) {
            issues.push(
                error(
                    fileName,
                    sourceRowNumber,
                    'order_item_id',
                    'DUPLICATE_KEY',
                    `Duplicate order item ${key}.`,
                ),
            );
        }
    }

    if (orderId && !catalog.orderIds.has(orderId)) {
        issues.push(
            error(
                fileName,
                sourceRowNumber,
                'order_id',
                'MISSING_PARENT',
                `order_id ${orderId} is not present in the orders file.`,
            ),
        );
    }

    if (productId && !catalog.productIds.has(productId)) {
        issues.push(
            error(
                fileName,
                sourceRowNumber,
                'product_id',
                'MISSING_PARENT',
                `product_id ${productId} is not present in the products file.`,
            ),
        );
    }

    if (sellerId && !catalog.sellerIds.has(sellerId)) {
        issues.push(
            error(
                fileName,
                sourceRowNumber,
                'seller_id',
                'MISSING_PARENT',
                `seller_id ${sellerId} is not present in the sellers file.`,
            ),
        );
    }

    if (issues.some((issue) => issue.severity === 'error')) {
        return { rejected: true, issues };
    }

    itemKeys.add(`${orderId}::${orderItemId}`);
    catalog.itemOrderIds.add(orderId!);
    const current = catalog.itemTotals.get(orderId!) ?? 0;
    catalog.itemTotals.set(
        orderId!,
        current + Number.parseFloat(price!) + Number.parseFloat(freight!),
    );

    if (Number.parseFloat(freight!) === 0) {
        catalog.zeroFreightCount += 1;
        issues.push(
            warning(
                fileName,
                sourceRowNumber,
                'freight_value',
                'ZERO_FREIGHT',
                'freight_value is zero.',
            ),
        );
    }

    return { rejected: false, issues };
}

export function validatePaymentRow(
    row: CsvRow,
    sourceRowNumber: number,
    catalog: ValidationCatalog,
    paymentKeys: Set<string>,
): RowValidationResult {
    const fileName = 'olist_order_payments_dataset.csv';
    const issues: ImportIssueInput[] = [];
    const orderId = requireText(row, 'order_id', fileName, sourceRowNumber, issues);
    requireText(row, 'payment_type', fileName, sourceRowNumber, issues);
    const sequential = parseRequiredInteger(row.payment_sequential);
    const installments = parseRequiredInteger(row.payment_installments);
    const paymentValue = parseRequiredDecimal(row.payment_value);

    if (sequential === null) {
        issues.push(
            error(
                fileName,
                sourceRowNumber,
                'payment_sequential',
                'INVALID_INTEGER',
                'payment_sequential must be an integer.',
            ),
        );
    }

    if (installments === null) {
        issues.push(
            error(
                fileName,
                sourceRowNumber,
                'payment_installments',
                'INVALID_INTEGER',
                'payment_installments must be an integer.',
            ),
        );
    }

    if (paymentValue === null) {
        issues.push(
            error(
                fileName,
                sourceRowNumber,
                'payment_value',
                'INVALID_DECIMAL',
                'payment_value must be numeric.',
            ),
        );
    } else if (isNegativeDecimal(paymentValue)) {
        issues.push(
            error(
                fileName,
                sourceRowNumber,
                'payment_value',
                'NEGATIVE_AMOUNT',
                'payment_value cannot be negative.',
            ),
        );
    }

    if (orderId && sequential !== null) {
        const key = `${orderId}::${sequential}`;
        if (paymentKeys.has(key)) {
            issues.push(
                error(
                    fileName,
                    sourceRowNumber,
                    'payment_sequential',
                    'DUPLICATE_KEY',
                    `Duplicate payment ${key}.`,
                ),
            );
        }
    }

    if (orderId && !catalog.orderIds.has(orderId)) {
        issues.push(
            error(
                fileName,
                sourceRowNumber,
                'order_id',
                'MISSING_PARENT',
                `order_id ${orderId} is not present in the orders file.`,
            ),
        );
    }

    if (issues.some((issue) => issue.severity === 'error')) {
        return { rejected: true, issues };
    }

    paymentKeys.add(`${orderId}::${sequential}`);
    catalog.paymentOrderIds.add(orderId!);
    const current = catalog.paymentTotals.get(orderId!) ?? 0;
    catalog.paymentTotals.set(orderId!, current + Number.parseFloat(paymentValue!));

    if (Number.parseFloat(paymentValue!) === 0) {
        catalog.zeroPaymentCount += 1;
        issues.push(
            warning(
                fileName,
                sourceRowNumber,
                'payment_value',
                'ZERO_PAYMENT',
                'payment_value is zero.',
            ),
        );
    }

    if (installments === 0) {
        issues.push(
            warning(
                fileName,
                sourceRowNumber,
                'payment_installments',
                'ZERO_INSTALLMENTS',
                'payment_installments is zero.',
            ),
        );
    }

    return { rejected: false, issues };
}

export function validateReviewRow(
    row: CsvRow,
    sourceRowNumber: number,
    catalog: ValidationCatalog,
    reviewKeys: Set<string>,
): RowValidationResult {
    const fileName = 'olist_order_reviews_dataset.csv';
    const issues: ImportIssueInput[] = [];
    const reviewId = requireText(row, 'review_id', fileName, sourceRowNumber, issues);
    const orderId = requireText(row, 'order_id', fileName, sourceRowNumber, issues);
    const score = parseRequiredInteger(row.review_score);

    if (score === null || score < 1 || score > 5) {
        issues.push(
            error(
                fileName,
                sourceRowNumber,
                'review_score',
                'INVALID_REVIEW_SCORE',
                'review_score must be an integer from 1 to 5.',
            ),
        );
    }

    if (!parseRequiredTimestamp(row.review_creation_date)) {
        issues.push(
            error(
                fileName,
                sourceRowNumber,
                'review_creation_date',
                'INVALID_TIMESTAMP',
                'review_creation_date must use YYYY-MM-DD HH:MM:SS.',
            ),
        );
    }

    if (!parseRequiredTimestamp(row.review_answer_timestamp)) {
        issues.push(
            error(
                fileName,
                sourceRowNumber,
                'review_answer_timestamp',
                'INVALID_TIMESTAMP',
                'review_answer_timestamp must use YYYY-MM-DD HH:MM:SS.',
            ),
        );
    }

    if (reviewId && orderId) {
        const key = `${reviewId}::${orderId}`;
        if (reviewKeys.has(key)) {
            issues.push(
                error(
                    fileName,
                    sourceRowNumber,
                    'review_id',
                    'DUPLICATE_KEY',
                    `Duplicate review key ${key}.`,
                ),
            );
        }
    }

    if (orderId && !catalog.orderIds.has(orderId)) {
        issues.push(
            error(
                fileName,
                sourceRowNumber,
                'order_id',
                'MISSING_PARENT',
                `order_id ${orderId} is not present in the orders file.`,
            ),
        );
    }

    if (issues.some((issue) => issue.severity === 'error')) {
        return { rejected: true, issues };
    }

    reviewKeys.add(`${reviewId}::${orderId}`);
    catalog.reviewOrderIds.add(orderId!);
    catalog.reviewIds.set(reviewId!, (catalog.reviewIds.get(reviewId!) ?? 0) + 1);
    return { rejected: false, issues };
}

export function validateGeolocationRow(row: CsvRow, sourceRowNumber: number): RowValidationResult {
    const fileName = 'olist_geolocation_dataset.csv';
    const issues: ImportIssueInput[] = [];
    requireText(row, 'geolocation_zip_code_prefix', fileName, sourceRowNumber, issues);
    requireText(row, 'geolocation_city', fileName, sourceRowNumber, issues);
    requireText(row, 'geolocation_state', fileName, sourceRowNumber, issues);

    if (parseRequiredDecimal(row.geolocation_lat) === null) {
        issues.push(
            error(
                fileName,
                sourceRowNumber,
                'geolocation_lat',
                'INVALID_DECIMAL',
                'geolocation_lat must be numeric.',
            ),
        );
    }

    if (parseRequiredDecimal(row.geolocation_lng) === null) {
        issues.push(
            error(
                fileName,
                sourceRowNumber,
                'geolocation_lng',
                'INVALID_DECIMAL',
                'geolocation_lng must be numeric.',
            ),
        );
    }

    return { rejected: issues.some((issue) => issue.severity === 'error'), issues };
}

export function validateRow(
    fileName: OlistFileName,
    row: CsvRow,
    sourceRowNumber: number,
    catalog: ValidationCatalog,
    keys: {
        itemKeys: Set<string>;
        paymentKeys: Set<string>;
        reviewKeys: Set<string>;
    },
): RowValidationResult {
    switch (fileName) {
        case 'product_category_name_translation.csv':
            return validateTranslationRow(row, sourceRowNumber, catalog);
        case 'olist_customers_dataset.csv':
            return validateCustomerRow(row, sourceRowNumber, catalog);
        case 'olist_sellers_dataset.csv':
            return validateSellerRow(row, sourceRowNumber, catalog);
        case 'olist_products_dataset.csv':
            return validateProductRow(row, sourceRowNumber, catalog);
        case 'olist_orders_dataset.csv':
            return validateOrderRow(row, sourceRowNumber, catalog);
        case 'olist_order_items_dataset.csv':
            return validateOrderItemRow(row, sourceRowNumber, catalog, keys.itemKeys);
        case 'olist_order_payments_dataset.csv':
            return validatePaymentRow(row, sourceRowNumber, catalog, keys.paymentKeys);
        case 'olist_order_reviews_dataset.csv':
            return validateReviewRow(row, sourceRowNumber, catalog, keys.reviewKeys);
        case 'olist_geolocation_dataset.csv':
            return validateGeolocationRow(row, sourceRowNumber);
    }
}
