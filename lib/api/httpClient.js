import axios from 'axios';

import { HttpError } from './httpError';
import { SESSION_EXPIRED_EVENT } from './authEvents';

/**
 * Return the Axios response. Feature API modules interpret the response contract.
 * Network and abort errors propagate unchanged.
 */
export async function httpClient(url, options) {
  const { redirectOnUnauthorized = true, ...requestOptions } = options ?? {};
  try {
    return await axios.request({ ...requestOptions, url });
  } catch (error) {
    if (axios.isAxiosError(error) && error.response) {
      if (redirectOnUnauthorized && error.response.status === 401 && typeof window !== 'undefined') {
        window.dispatchEvent(new Event(SESSION_EXPIRED_EVENT));
      }
      throw new HttpError(error.response);
    }
    throw error;
  }
}
