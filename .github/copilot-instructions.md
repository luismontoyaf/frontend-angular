# Instrucciones para GitHub Copilot — Frontend Lumo

## Contexto del proyecto

Lumo es una plataforma SaaS de gestión comercial para ventas, clientes, inventarios, productos, facturación, reportes y POS.

- Framework: Angular 19.
- Lenguaje: TypeScript.
- Interfaz: Angular Material y Tailwind CSS.
- Comunicación con el backend mediante API HTTP.
- Repositorio independiente del backend .NET.

## Reglas de desarrollo

1. Antes de modificar una funcionalidad, revisa los componentes, servicios, modelos y rutas existentes.
2. Reutiliza los patrones del proyecto. No introduzcas otra arquitectura ni reorganices carpetas sin necesidad.
3. Mantén separadas las responsabilidades de componentes visuales, servicios, modelos y acceso a la API siguiendo las convenciones existentes.
4. Usa los mecanismos de formularios, enrutamiento e inyección de dependencias de Angular que ya utiliza el proyecto.
5. Respeta Angular Material, Tailwind CSS y los estilos existentes. Evita añadir librerías sin una justificación concreta.
6. No dupliques servicios, componentes ni modelos cuando ya exista una implementación reutilizable.
7. No inventes endpoints ni estructuras JSON. Comprueba los servicios existentes y coordina los cambios con el contrato real del backend.
8. Gestiona adecuadamente los estados de carga, los errores y las respuestas vacías.
9. Conserva la compatibilidad con la autenticación y el aislamiento de datos por empresa que implementa Lumo.
10. No expongas secretos, tokens ni credenciales en el código del cliente.
11. Evita refactorizaciones masivas y cambios visuales no solicitados.
12. No modifiques los workflows de CI/CD ni la configuración de producción sin autorización explícita.

## Interfaz y experiencia de usuario

- Mantén la identidad visual y las convenciones de diseño existentes.
- Prioriza interfaces claras, consistentes, responsivas y accesibles.
- Reutiliza los componentes visuales existentes cuando sea posible.
- No cambies comportamientos funcionales para realizar únicamente mejoras estéticas, salvo que se solicite.

## Integración con el backend

Cuando una tarea requiera cambios tanto en frontend como en backend:

- Identifica los contratos HTTP y los modelos involucrados.
- Mantén coherentes los nombres de propiedades, tipos, validaciones y formatos de respuesta.
- Considera los errores HTTP y los permisos del usuario.
- No asumas que ocultar información en la interfaz sustituye la autorización del backend.

## Pruebas y entrega

- Añade o actualiza pruebas cuando exista infraestructura apropiada.
- Resume los archivos modificados y cualquier decisión importante.
- No afirmes que las pruebas o la compilación fueron exitosas si no se ejecutaron y verificaron.