import {
  HttpEvent,
  HttpErrorResponse,
  HttpInterceptorFn,
} from '@angular/common/http';
import { inject } from '@angular/core';
import { Observable, catchError, switchMap, throwError } from 'rxjs';
import { AuthService } from '../services/Auth/auth.service';

export const AuthInterceptor: HttpInterceptorFn = (req, next) => {
  const authService = inject(AuthService);
  const requestPath = new URL(req.url, window.location.origin).pathname;
  const isPlatformRequest = req.url.includes('/platform-auth/') || req.url.includes('/subscriptions/');
  const isCreatorLogin = requestPath.endsWith('/platform-auth/login');
  const isTenantValidation = req.url.includes('/info/validate');
  const isPublicAuthRequest = [
    '/auth/login',
    '/auth/logout',
    '/auth/refresh',
    '/auth/password-reset/request',
    '/auth/password-reset/confirm',
  ].some(path => requestPath.endsWith(path));
  const isProtectedTenantRequest = !isPlatformRequest && !isTenantValidation && !isPublicAuthRequest;
  const tenant = sessionStorage.getItem('tenantId');

  if (!tenant && !isTenantValidation && !isPlatformRequest && !isPublicAuthRequest) {
    window.location.href = '/invalid-tenant';
    return throwError(() => new Error('Tenant no definido'));
  }

  if (isProtectedTenantRequest && !authService.isSessionActive()) {
    authService.expireSession();
    return throwError(() => new Error('La sesión expiró por inactividad.'));
  }

  const creatorToken = isPlatformRequest && !isCreatorLogin
    ? sessionStorage.getItem('creatorToken')
    : null;
  const accessToken = isPlatformRequest
    ? creatorToken
    : isPublicAuthRequest || isTenantValidation
      ? null
      : authService.getToken();

  const sendRequest = (
    token: string | null,
    sessionRefreshed = false
  ): Observable<HttpEvent<unknown>> => {
    const headers: Record<string, string> = {};
    if (token) headers['Authorization'] = `Bearer ${token}`;
    if (tenant && !isPlatformRequest) headers['X-Tenant-Id'] = tenant;

    return next(req.clone({ setHeaders: headers })).pipe(
      catchError((error: HttpErrorResponse): Observable<HttpEvent<unknown>> => {
        if (error.status === 401 && isPlatformRequest) {
          if (!isCreatorLogin) {
            sessionStorage.removeItem('creatorToken');
            window.location.assign('/creator/login');
          }
          return throwError(() => error);
        }

        if (error.status !== 401 || !isProtectedTenantRequest) {
          return throwError(() => error);
        }

        if (sessionRefreshed || !authService.isSessionActive()) {
          authService.expireSession();
          return throwError(() => error);
        }

        return authService.refreshToken().pipe(
          switchMap(newToken => sendRequest(newToken, true)),
          catchError(refreshError => {
            authService.expireSession();
            return throwError(() => refreshError);
          })
        );
      })
    );
  };

  if (
    isProtectedTenantRequest
    && accessToken
    && authService.isTokenExpired(accessToken)
  ) {
    return authService.refreshToken().pipe(
      switchMap(newToken => sendRequest(newToken, true)),
      catchError(error => {
        authService.expireSession();
        return throwError(() => error);
      })
    );
  }

  return sendRequest(accessToken);
};
