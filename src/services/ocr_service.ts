import { CameraView, useCameraPermissions } from "expo-camera";

export { CameraView, useCameraPermissions };

export type OcrResult = {
  merchant: string;
  total: number;
  rawText: string;
};

export async function runInvoiceOcr(): Promise<OcrResult> {
  await new Promise((resolve) => setTimeout(resolve, 700));
  return {
    merchant: "Quán ăn",
    total: 248000,
    rawText: "QUAN AN\nTong cong: 248.000 VND\nCam on quy khach"
  };
}
