/** Browser preview only: a browser has no protected store. */
export const readSecret = (key: string) => localStorage.getItem(key);
export const writeSecret = (key: string, value: string) => localStorage.setItem(key, value);
export const deleteSecret = async (key: string) => localStorage.removeItem(key);
