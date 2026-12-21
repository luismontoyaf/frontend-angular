import { inject } from '@angular/core';
import { CanActivateFn, CanMatchFn, Router } from '@angular/router';
import { catchError, map, of } from 'rxjs';
import { AuthService } from '../services/Auth/auth.service';
import { GetInfoService } from '../services/GetInfo/get-info.service';

export const authGuardCanActivate: CanActivateFn = () => {
  return inject(AuthService).validateSession();
};

export const authGuardCanMatch: CanMatchFn = () => {
  return inject(AuthService).validateSession();
};

export const plusPlanGuard: CanActivateFn = route => {
  const getInfoService = inject(GetInfoService);
  const router = inject(Router);
  const tenantId = route.pathFromRoot
    .map(snapshot => snapshot.paramMap.get('tenantId'))
    .find((value): value is string => !!value);

  if (!tenantId) return false;

  return getInfoService.getUserInfo().pipe(
    map((user: any) => {
      const isAdmin = ['1', 'Administrador'].includes(String(user.role));
      return isAdmin && user.subscriptionPlan === 'plus'
        ? true
        : router.createUrlTree(['/', tenantId, 'dashboard', 'home']);
    }),
    catchError(error => {
      console.error('No fue posible verificar el plan de la empresa:', error);
      return of(router.createUrlTree(['/', tenantId, 'dashboard', 'home']));
    })
  );
};

export const companyAdminGuard: CanActivateFn = route => {
  const getInfoService = inject(GetInfoService);
  const router = inject(Router);
  const tenantId = route.pathFromRoot
    .map(snapshot => snapshot.paramMap.get('tenantId'))
    .find((value): value is string => !!value);

  if (!tenantId) return false;

  return getInfoService.getUserInfo().pipe(
    map((user: any) => ['1', 'Administrador'].includes(String(user.role))
      ? true
      : router.createUrlTree(['/', tenantId, 'dashboard', 'home'])),
    catchError(error => {
      console.error('No fue posible verificar los permisos de configuración:', error);
      return of(router.createUrlTree(['/', tenantId, 'dashboard', 'home']));
    })
  );
};
