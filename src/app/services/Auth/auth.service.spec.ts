import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideHttpClient } from '@angular/common/http';
import { fakeAsync, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { AuthService } from './auth.service';
import { environment } from '../../../environments/environment.development';

describe('AuthService', () => {
  let service: AuthService;
  let httpTestingController: HttpTestingController;

  beforeEach(() => {
    sessionStorage.clear();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([])
      ]
    });
    service = TestBed.inject(AuthService);
    httpTestingController = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    sessionStorage.clear();
    httpTestingController.verify();
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  it('uses the database inactivity timeout in minutes', fakeAsync(() => {
    sessionStorage.setItem('token', 'token');
    sessionStorage.setItem('refreshToken', 'refresh-token');
    service.initInactivityMonitor(true);

    const request = httpTestingController.expectOne(`${environment.apiUrl}/info/getParameter`);
    expect(request.request.body).toEqual({ NombreParametro: 'TIEMPO_INACTIVIDAD_MINUTOS' });
    request.flush('1');

    sessionStorage.setItem('sessionLastActivityAt', (Date.now() - 60 * 1000).toString());
    expect(service.isSessionActive()).toBeFalse();

    service.logout().subscribe();
    httpTestingController.expectOne(`${environment.apiUrl}/auth/logout`).flush({});
  }));
});
