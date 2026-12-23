/** Public Delhivery tracking page for an AWB. */
export const trackUrl = (awb: string) => `https://www.delhivery.com/track/package/${encodeURIComponent(awb)}`;
