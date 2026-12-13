import api from './api';
import { ProductLookupResponse } from '../types';

export const productService = {
  async lookupBarcode(barcode: string): Promise<ProductLookupResponse> {
    const response = await api.get<ProductLookupResponse>(`/products/barcode/${barcode}`);
    return response.data;
  },
};
