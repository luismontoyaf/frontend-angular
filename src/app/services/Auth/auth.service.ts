import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Router } from '@angular/router';
import { Observable, catchError, finalize, map, of, shareReplay, switchMap, tap, throwError } from 'rxjs';
import { environment } from '../../../environments/environment.development';
import { jwtDecode } from 'jwt-decode';
import { GetInfoService } from '../GetInfo/get-info.service';

@Injectable({
  providedIn: 'root',
})
export class AuthService {
  private apiUrl = environment.apiUrl;
  private readonly defaultInactivityLimit = 10 * 60 * 1000;
  private inactivityLimit = this.defaultInactivityLimit;
  private readonly keepAliveInterval = 2 * 60 * 1000;
  private readonly lastActivityKey = 'sessionLastActivityAt';
  private readonly inactivityParameter = 'TIEMPO_INACTIVIDAD_MINUTOS';

  private inactivityTimeout: ReturnType<typeof setTimeout> | null = null;
  private lastKeepAliveAt = 0;
  private activityMonitoring = false;
  private terminatingSession = false;
  private inactivityConfigLoaded = false;
  private inactivityConfigRequest$: Observable<void> | null = null;
  private refreshRequest$: Observable<string> | null = null;
  private readonly activityListener = () => this.handleUserActivity();

  constructor(
    private http: HttpClient,
    private router: Router,
    private getInfoService: GetInfoService
  ) {}

  login(username: string, password: string, tenantId: string): Observable<any> {
    const headers = new HttpHeaders({ 'Content-Type': 'application/json' });
    const body = { username, password, tenantIdentifier: tenantId };
    return this.http.post(`${this.apiUrl}/auth/login`, body, { headers });
  }

  switchBranch(branchId: number): Observable<any> {
    return this.http.post(`${this.apiUrl}/auth/switch-branch`, { branchId });
  }

  requestPasswordReset(email: string, tenantIdentifier: string): Observable<{ message: string }> {
    return this.http.post<{ message: string }>(`${this.apiUrl}/auth/password-reset/request`, {
      email,
      tenantIdentifier
    });
  }

  resetPassword(token: string, newPassword: string, tenantIdentifier: string): Observable<{ message: string }> {
    return this.http.post<{ message: string }>(`${this.apiUrl}/auth/password-reset/confirm`, {
      token,
      newPassword,
      tenantIdentifier
    });
  }

  logout(): Observable<any> {
    const refreshToken = sessionStorage.getItem('refreshToken');
    const tenantId = sessionStorage.getItem('tenantId');
    this.stopSessionMonitoring();
    this.terminatingSession = true;
    sessionStorage.clear();
    if (tenantId) sessionStorage.setItem('tenantId', tenantId);
    this.router.navigate(tenantId ? [`/${tenantId}`] : ['/invalid-tenant']);

    if (!refreshToken) return of(null);

    return this.http.post(`${this.apiUrl}/auth/logout`, { refreshToken }).pipe(
      catchError(error => {
        console.warn('No fue posible invalidar la sesión en el servidor:', error);
        return of(null);
      })
    );
  }

  expireSession(): void {
    if (this.terminatingSession) return;
    this.logout().subscribe();
  }

  isLoggedIn(): boolean {
    return !!sessionStorage.getItem('token');
  }

  isSessionActive(): boolean {
    return !!sessionStorage.getItem('token')
      && !!sessionStorage.getItem('refreshToken')
      && (!!this.inactivityConfigRequest$ || !this.hasInactivityExpired());
  }

  isTokenExpired(token: string): boolean {
    try {
      const decoded = jwtDecode<{ exp?: number }>(token);
      return !decoded.exp || decoded.exp * 1000 <= Date.now();
    } catch {
      return true;
    }
  }

  validateSession(): Observable<boolean> {
    const tenantId = sessionStorage.getItem('tenantId');
    const token = this.getToken();

    if (!tenantId) {
      this.expireSession();
      return of(false);
    }

    if (!token || !sessionStorage.getItem('refreshToken')) {
      this.expireSession();
      return of(false);
    }

    return this.loadInactivityLimit().pipe(
      map(() => {
        if (this.hasInactivityExpired() || !this.initInactivityMonitor()) {
          this.expireSession();
          return false;
        }
        return true;
      }),
      switchMap(isActive => {
        if (!isActive || !this.isTokenExpired(token)) return of(isActive);
        return this.refreshToken().pipe(
          map(() => true),
          catchError(() => of(false))
        );
      })
    );
  }

  refreshToken(): Observable<string> {
    if (!this.isSessionActive()) {
      this.expireSession();
      return throwError(() => new Error('La sesión expiró por inactividad.'));
    }

    if (this.refreshRequest$) return this.refreshRequest$;

    const refreshToken = sessionStorage.getItem('refreshToken');
    if (!refreshToken) {
      this.expireSession();
      return throwError(() => new Error('No hay un token de renovación disponible.'));
    }

    this.refreshRequest$ = this.http.post<any>(`${this.apiUrl}/auth/refresh`, { refreshToken }).pipe(
      map(response => {
        const token = response.token ?? response.Token;
        const newRefreshToken = response.refreshToken ?? response.RefreshToken;
        if (!token || !newRefreshToken || !this.isSessionActive()) {
          throw new Error('La sesión expiró o la respuesta de renovación no es válida.');
        }

        sessionStorage.setItem('token', token);
        sessionStorage.setItem('refreshToken', newRefreshToken);
        return token as string;
      }),
      catchError(error => {
        this.expireSession();
        return throwError(() => error);
      }),
      finalize(() => {
        this.refreshRequest$ = null;
      }),
      shareReplay({ bufferSize: 1, refCount: false })
    );

    return this.refreshRequest$;
  }

  getToken(): string | null {
    return sessionStorage.getItem('token');
  }

  initInactivityMonitor(startNewSession = false): boolean {
    if (startNewSession) {
      this.inactivityConfigLoaded = false;
      this.inactivityLimit = this.defaultInactivityLimit;
      sessionStorage.setItem(this.lastActivityKey, Date.now().toString());
      this.lastKeepAliveAt = Date.now();
      this.terminatingSession = false;
      this.loadInactivityLimit().subscribe();
    } else if (this.hasInactivityExpired()) {
      this.expireSession();
      return false;
    }

    if (!this.activityMonitoring) {
      document.addEventListener('pointermove', this.activityListener, { passive: true });
      document.addEventListener('pointerdown', this.activityListener, { passive: true });
      document.addEventListener('keydown', this.activityListener);
      document.addEventListener('touchstart', this.activityListener, { passive: true });
      document.addEventListener('scroll', this.activityListener, { passive: true });
      this.activityMonitoring = true;
    }

    this.scheduleInactivityTimeout();
    return true;
  }

  private loadInactivityLimit(): Observable<void> {
    if (this.inactivityConfigLoaded) return of(undefined);
    if (this.inactivityConfigRequest$) return this.inactivityConfigRequest$;

    this.inactivityConfigRequest$ = this.getInfoService
      .getParameter(this.inactivityParameter)
      .pipe(
        map(value => {
          const minutes = Number(value);
          if (!Number.isFinite(minutes) || minutes <= 0) {
            console.error(
              `El parámetro ${this.inactivityParameter} debe ser un número positivo de minutos.`
            );
            this.inactivityConfigLoaded = true;
            return;
          }

          this.inactivityLimit = minutes * 60 * 1000;
          this.inactivityConfigLoaded = true;
        }),
        catchError(error => {
          console.error(
            `No fue posible cargar el parámetro ${this.inactivityParameter}; se conservarán los ${this.defaultInactivityLimit / 60000} minutos predeterminados.`,
            error
          );
          return of(undefined);
        }),
        tap(() => {
          if (this.activityMonitoring && this.isLoggedIn()) {
            this.scheduleInactivityTimeout();
          }
        }),
        map(() => undefined),
        finalize(() => {
          this.inactivityConfigRequest$ = null;
        }),
        shareReplay({ bufferSize: 1, refCount: false })
      );

    return this.inactivityConfigRequest$;
  }

  private getLastActivityAt(): number | null {
    const storedActivity = Number(sessionStorage.getItem(this.lastActivityKey));
    if (Number.isFinite(storedActivity) && storedActivity > 0) return storedActivity;

    const token = this.getToken();
    if (!token) return null;

    try {
      const decoded = jwtDecode<{ iat?: number }>(token);
      return decoded.iat ? decoded.iat * 1000 : null;
    } catch {
      return null;
    }
  }

  private hasInactivityExpired(now = Date.now()): boolean {
    const lastActivityAt = this.getLastActivityAt();
    return lastActivityAt === null || now - lastActivityAt >= this.inactivityLimit;
  }

  private handleUserActivity(): void {
    if (!this.isLoggedIn()) return;

    if (this.hasInactivityExpired()) {
      this.expireSession();
      return;
    }

    const now = Date.now();
    const lastActivityAt = this.getLastActivityAt();
    if (lastActivityAt === null || now - lastActivityAt >= 1000) {
      sessionStorage.setItem(this.lastActivityKey, now.toString());
    }
    this.scheduleInactivityTimeout();

    if (now - this.lastKeepAliveAt < this.keepAliveInterval) return;
    this.lastKeepAliveAt = now;
    this.http.post(`${this.apiUrl}/auth/keepalive`, {}).subscribe({
      error: error => {
        if (error.status === 401) {
          this.expireSession();
          return;
        }
        console.error('No fue posible renovar la actividad de la sesión:', error);
      }
    });
  }

  private scheduleInactivityTimeout(): void {
    if (this.inactivityTimeout) clearTimeout(this.inactivityTimeout);

    const lastActivityAt = this.getLastActivityAt();
    if (lastActivityAt === null) {
      this.expireSession();
      return;
    }

    const remaining = this.inactivityLimit - (Date.now() - lastActivityAt);
    this.inactivityTimeout = setTimeout(() => {
      if (this.hasInactivityExpired()) this.expireSession();
      else this.scheduleInactivityTimeout();
    }, Math.max(0, remaining));
  }

  private stopSessionMonitoring(): void {
    if (this.activityMonitoring) {
      document.removeEventListener('pointermove', this.activityListener);
      document.removeEventListener('pointerdown', this.activityListener);
      document.removeEventListener('keydown', this.activityListener);
      document.removeEventListener('touchstart', this.activityListener);
      document.removeEventListener('scroll', this.activityListener);
      this.activityMonitoring = false;
    }
    if (this.inactivityTimeout) clearTimeout(this.inactivityTimeout);
    this.inactivityTimeout = null;
  }
}
