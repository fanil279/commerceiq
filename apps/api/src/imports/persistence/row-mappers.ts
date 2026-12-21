import type { CsvRow } from '../csv/csv-parser.service';
import {
    parseOptionalInteger,
    parseOptionalText,
    parseOptionalTimestamp,
    parseRequiredDecimal,
    parseRequiredInteger,
    parseRequiredText,
    parseRequiredTimestamp,
} from '../csv/field-parsers';

export function mapTranslation(row: CsvRow) {
    return {
        productCategoryName: parseRequiredText(row.product_category_name)!,
        productCategoryNameEnglish: parseRequiredText(row.product_category_name_english)!,
    };
}

export function mapCustomer(row: CsvRow) {
    return {
        customerId: parseRequiredText(row.customer_id)!,
        customerUniqueId: parseRequiredText(row.customer_unique_id)!,
        customerZipCodePrefix: parseRequiredText(row.customer_zip_code_prefix)!,
        customerCity: parseRequiredText(row.customer_city)!,
        customerState: parseRequiredText(row.customer_state)!,
    };
}

export function mapSeller(row: CsvRow) {
    return {
        sellerId: parseRequiredText(row.seller_id)!,
        sellerZipCodePrefix: parseRequiredText(row.seller_zip_code_prefix)!,
        sellerCity: parseRequiredText(row.seller_city)!,
        sellerState: parseRequiredText(row.seller_state)!,
    };
}

export function mapProduct(row: CsvRow) {
    return {
        productId: parseRequiredText(row.product_id)!,
        productCategoryName: parseOptionalText(row.product_category_name),
        productNameLenght: parseOptionalInteger(row.product_name_lenght) ?? null,
        productDescriptionLenght: parseOptionalInteger(row.product_description_lenght) ?? null,
        productPhotosQty: parseOptionalInteger(row.product_photos_qty) ?? null,
        productWeightG: parseOptionalInteger(row.product_weight_g) ?? null,
        productLengthCm: parseOptionalInteger(row.product_length_cm) ?? null,
        productHeightCm: parseOptionalInteger(row.product_height_cm) ?? null,
        productWidthCm: parseOptionalInteger(row.product_width_cm) ?? null,
    };
}

export function mapOrder(row: CsvRow) {
    return {
        orderId: parseRequiredText(row.order_id)!,
        customerId: parseRequiredText(row.customer_id)!,
        orderStatus: parseRequiredText(row.order_status)!,
        orderPurchaseTimestamp: parseRequiredTimestamp(row.order_purchase_timestamp)!,
        orderApprovedAt: parseOptionalTimestamp(row.order_approved_at) ?? null,
        orderDeliveredCarrierDate: parseOptionalTimestamp(row.order_delivered_carrier_date) ?? null,
        orderDeliveredCustomerDate:
            parseOptionalTimestamp(row.order_delivered_customer_date) ?? null,
        orderEstimatedDeliveryDate: parseRequiredTimestamp(row.order_estimated_delivery_date)!,
    };
}

export function mapOrderItem(row: CsvRow) {
    return {
        orderId: parseRequiredText(row.order_id)!,
        orderItemId: parseRequiredInteger(row.order_item_id)!,
        productId: parseRequiredText(row.product_id)!,
        sellerId: parseRequiredText(row.seller_id)!,
        shippingLimitDate: parseRequiredTimestamp(row.shipping_limit_date)!,
        price: parseRequiredDecimal(row.price)!,
        freightValue: parseRequiredDecimal(row.freight_value)!,
    };
}

export function mapPayment(row: CsvRow) {
    return {
        orderId: parseRequiredText(row.order_id)!,
        paymentSequential: parseRequiredInteger(row.payment_sequential)!,
        paymentType: parseRequiredText(row.payment_type)!,
        paymentInstallments: parseRequiredInteger(row.payment_installments)!,
        paymentValue: parseRequiredDecimal(row.payment_value)!,
    };
}

export function mapReview(row: CsvRow) {
    return {
        reviewId: parseRequiredText(row.review_id)!,
        orderId: parseRequiredText(row.order_id)!,
        reviewScore: parseRequiredInteger(row.review_score)!,
        reviewCommentTitle: parseOptionalText(row.review_comment_title),
        reviewCommentMessage: parseOptionalText(row.review_comment_message),
        reviewCreationDate: parseRequiredTimestamp(row.review_creation_date)!,
        reviewAnswerTimestamp: parseRequiredTimestamp(row.review_answer_timestamp)!,
    };
}

export function mapGeolocation(row: CsvRow) {
    return {
        geolocationZipCodePrefix: parseRequiredText(row.geolocation_zip_code_prefix)!,
        geolocationLat: parseRequiredDecimal(row.geolocation_lat)!,
        geolocationLng: parseRequiredDecimal(row.geolocation_lng)!,
        geolocationCity: parseRequiredText(row.geolocation_city)!,
        geolocationState: parseRequiredText(row.geolocation_state)!,
    };
}
