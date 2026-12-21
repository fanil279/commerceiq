import type { ImportIssueSeverity, OlistFileName } from '@commerceiq/shared';

export type ImportIssueInput = {
    fileName: string;
    sourceRowNumber: number | null;
    fieldName: string | null;
    severity: ImportIssueSeverity;
    ruleCode: string;
    message: string;
};

export type FileImportStats = {
    fileName: OlistFileName;
    rowsRead: number;
    rowsRejected: number;
    warningCount: number;
};

export type ValidationCatalog = {
    categoryNames: Set<string>;
    translatedCategories: Set<string>;
    customerIds: Set<string>;
    sellerIds: Set<string>;
    productIds: Set<string>;
    orderIds: Set<string>;
    orderCustomerIds: Set<string>;
    itemOrderIds: Set<string>;
    paymentOrderIds: Set<string>;
    reviewOrderIds: Set<string>;
    reviewIds: Map<string, number>;
    itemTotals: Map<string, number>;
    paymentTotals: Map<string, number>;
    missingCategoryCount: number;
    zeroFreightCount: number;
    zeroPaymentCount: number;
    missingApprovedCount: number;
    missingCarrierDateCount: number;
    missingCustomerDateCount: number;
};

export function createValidationCatalog(): ValidationCatalog {
    return {
        categoryNames: new Set(),
        translatedCategories: new Set(),
        customerIds: new Set(),
        sellerIds: new Set(),
        productIds: new Set(),
        orderIds: new Set(),
        orderCustomerIds: new Set(),
        itemOrderIds: new Set(),
        paymentOrderIds: new Set(),
        reviewOrderIds: new Set(),
        reviewIds: new Map(),
        itemTotals: new Map(),
        paymentTotals: new Map(),
        missingCategoryCount: 0,
        zeroFreightCount: 0,
        zeroPaymentCount: 0,
        missingApprovedCount: 0,
        missingCarrierDateCount: 0,
        missingCustomerDateCount: 0,
    };
}
