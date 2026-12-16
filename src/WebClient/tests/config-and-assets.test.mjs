import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const clientRoot = path.resolve(__dirname, '..');
const srcRoot = path.resolve(clientRoot, '..');

test('Forest Sanctuary visual assets exist and are non-empty', () => {
  const requiredImages = [
    'forest-hero.jpg',
    'forest-deluxe.jpg',
    'forest-suite.jpg',
    'forest-pool.jpg',
    'room-suite.jpg',
    'room-garden.jpg',
    'room-stream.jpg',
    'room-valley.jpg',
    'room-zen.jpg',
    'room-family.jpg',
    'room-villa.jpg',
  ];

  for (const filename of requiredImages) {
    const filePath = path.join(clientRoot, 'public', 'images', filename);
    assert.equal(fs.existsSync(filePath), true, `Missing image asset: ${filename}`);
    const stat = fs.statSync(filePath);
    assert.ok(stat.size > 10_000, `Image ${filename} unexpectedly small: ${stat.size} bytes`);
  }
});

test('ApiGateway YARP configures all 6 routes to HotelService (5100) and FoodOrderService (5200)', () => {
  const gwPath = path.join(srcRoot, 'ApiGateway', 'appsettings.json');
  const gw = JSON.parse(fs.readFileSync(gwPath, 'utf8'));

  const routes = gw.ReverseProxy?.Routes;
  const clusters = gw.ReverseProxy?.Clusters;
  assert.ok(routes, 'ReverseProxy.Routes missing');
  assert.ok(clusters, 'ReverseProxy.Clusters missing');

  const expectedRoutes = [
    ['auth-route', 'hotel-cluster', '/api/auth/{**catch-all}'],
    ['rooms-route', 'hotel-cluster', '/api/rooms/{**catch-all}'],
    ['bookings-route', 'hotel-cluster', '/api/bookings/{**catch-all}'],
    ['pos-route', 'pos-cluster', '/api/pos/{**catch-all}'],
    ['users-route', 'hotel-cluster', '/api/users/{**catch-all}'],
    ['reports-route', 'hotel-cluster', '/api/reports/{**catch-all}'],
  ];

  for (const [routeId, clusterId, matchPath] of expectedRoutes) {
    assert.equal(routes[routeId]?.ClusterId, clusterId, `Route ${routeId} ClusterId mismatch`);
    assert.equal(routes[routeId]?.Match?.Path, matchPath, `Route ${routeId} Match.Path mismatch`);
  }

  assert.equal(clusters['hotel-cluster']?.Destinations?.['hotel-api-1']?.Address, 'http://localhost:5100');
  assert.equal(clusters['pos-cluster']?.Destinations?.['pos-api-1']?.Address, 'http://localhost:5200');
});

test('Hotel.API and FoodOrder.API share identical JWT SecretKey, Issuer and Audience', () => {
  const hotelCfg = JSON.parse(
    fs.readFileSync(path.join(srcRoot, 'Services', 'HotelService', 'Hotel.API', 'appsettings.json'), 'utf8')
  );
  const posCfg = JSON.parse(
    fs.readFileSync(path.join(srcRoot, 'Services', 'FoodOrderService', 'FoodOrder.API', 'appsettings.json'), 'utf8')
  );

  assert.ok(hotelCfg.JwtSettings?.SecretKey?.length >= 16);
  assert.equal(hotelCfg.JwtSettings.SecretKey, posCfg.JwtSettings?.SecretKey);
  assert.equal(hotelCfg.JwtSettings.Issuer, posCfg.JwtSettings?.Issuer);
  assert.equal(hotelCfg.JwtSettings.Audience, posCfg.JwtSettings?.Audience);
});

test('Phase 4 Docker, Nginx, env template, and deployment docs are properly configured', () => {
  const expectedFiles = [
    path.join(srcRoot, 'Services', 'HotelService', 'Hotel.API', 'Dockerfile'),
    path.join(srcRoot, 'Services', 'FoodOrderService', 'FoodOrder.API', 'Dockerfile'),
    path.join(srcRoot, 'ApiGateway', 'Dockerfile'),
    path.join(clientRoot, 'Dockerfile'),
    path.join(clientRoot, 'nginx.conf'),
    path.join(srcRoot, '.dockerignore'),
    path.join(srcRoot, 'docker-compose.prod.yml'),
    path.join(srcRoot, 'DEPLOY.md'),
  ];

  for (const file of expectedFiles) {
    assert.equal(fs.existsSync(file), true, `Missing Phase 4 file: ${file}`);
  }
  assert.equal(
    fs.existsSync(path.join(srcRoot, '.env.example')) ||
      fs.existsSync(path.resolve(srcRoot, '..', '.env.example')),
    true,
    'Missing .env.example file'
  );

  const nginxConf = fs.readFileSync(path.join(clientRoot, 'nginx.conf'), 'utf8');
  assert.match(nginxConf, /proxy_pass\s+http:\/\/api-gateway:8080\/api\/;/);
  assert.match(nginxConf, /try_files\s+\$uri\s+\$uri\/\s+\/index\.html;/);

  const composeText = fs.readFileSync(path.join(srcRoot, 'docker-compose.prod.yml'), 'utf8');
  for (const serviceName of ['sqlserver:', 'rabbitmq:', 'hotel-api:', 'foodorder-api:', 'api-gateway:', 'webclient:']) {
    assert.ok(composeText.includes(serviceName), `docker-compose.prod.yml missing service ${serviceName}`);
  }
  assert.ok(composeText.includes('hotel-api-1'), 'Compose YARP override must match hotel-api-1 destination');
  assert.ok(composeText.includes('pos-api-1'), 'Compose YARP override must match pos-api-1 destination');
  assert.ok(composeText.includes('ConnectionStrings__HotelDbConnection'), 'Compose must set HotelDbConnection');
  assert.ok(composeText.includes('ConnectionStrings__PosDbConnection'), 'Compose must set PosDbConnection');
  assert.ok(composeText.includes('Cors__AllowedOriginsCsv'), 'Compose must pass Cors__AllowedOriginsCsv');

  const gwCfg = JSON.parse(fs.readFileSync(path.join(srcRoot, 'ApiGateway', 'appsettings.json'), 'utf8'));
  assert.ok(Array.isArray(gwCfg.Cors?.AllowedOrigins), 'ApiGateway appsettings.json missing Cors.AllowedOrigins array');
});

test('Phase 1 Production Hardening: Docker ports, Nginx security headers, Gateway IP, secret fail-fast & Webhook ID guard', () => {
  const composeText = fs.readFileSync(path.join(srcRoot, 'docker-compose.prod.yml'), 'utf8');
  assert.ok(composeText.includes('127.0.0.1:${RABBITMQ_MGMT_PORT:-15672}:15672'), 'RabbitMQ mgmt port must bind to 127.0.0.1');
  assert.ok(composeText.includes('127.0.0.1:${GATEWAY_PORT:-5000}:8080'), 'Gateway port must bind to 127.0.0.1');
  assert.ok(composeText.includes('WebhookSettings__VietQrSecret'), 'hotel-api must receive WebhookSettings__VietQrSecret');
  assert.ok(composeText.includes('EmailSettings__SmtpHost'), 'hotel-api must receive EmailSettings__SmtpHost');
  assert.ok(composeText.includes('JWT_EXPIRATION_MINUTES:-15'), 'Production JWT expiration default must be 15 minutes');

  const nginxConf = fs.readFileSync(path.join(clientRoot, 'nginx.conf'), 'utf8');
  assert.ok(nginxConf.includes('server_tokens off;'), 'Nginx must hide version tokens');
  assert.ok(nginxConf.includes('Strict-Transport-Security'), 'Nginx must set HSTS header');
  assert.ok(nginxConf.includes('X-Content-Type-Options "nosniff"'), 'Nginx must set X-Content-Type-Options');
  assert.ok(nginxConf.includes('X-Frame-Options "SAMEORIGIN"'), 'Nginx must set X-Frame-Options');
  assert.ok(nginxConf.includes('CF-Connecting-IP'), 'Nginx must forward CF-Connecting-IP');

  const gwProgram = fs.readFileSync(path.join(srcRoot, 'ApiGateway', 'Program.cs'), 'utf8');
  assert.ok(gwProgram.includes('ResolveClientIp'), 'ApiGateway must resolve validated client IP');
  assert.ok(gwProgram.includes('172.16.0.0'), 'ApiGateway must restrict KnownNetworks to private proxy subnets');

  const hotelProgram = fs.readFileSync(path.join(srcRoot, 'Services', 'HotelService', 'Hotel.API', 'Program.cs'), 'utf8');
  assert.ok(hotelProgram.includes('Production startup blocked: JwtSettings:SecretKey'), 'Hotel.API must fail-fast on weak/default JWT secret');
  assert.ok(hotelProgram.includes('Production startup blocked: WebhookSettings:VietQrSecret'), 'Hotel.API must fail-fast on weak/default VietQR secret');

  const posProgram = fs.readFileSync(path.join(srcRoot, 'Services', 'FoodOrderService', 'FoodOrder.API', 'Program.cs'), 'utf8');
  assert.ok(posProgram.includes('Production startup blocked: JwtSettings:SecretKey'), 'FoodOrder.API must fail-fast on weak/default JWT secret');

  const webhookController = fs.readFileSync(
    path.join(srcRoot, 'Services', 'HotelService', 'Hotel.API', 'Controllers', 'WebhooksController.cs'),
    'utf8'
  );
  assert.ok(!webhookController.includes('TX-{Guid.NewGuid()'), 'WebhooksController must not fabricate random TX GUIDs');
  assert.ok(webhookController.includes('Thiếu mã giao dịch'), 'WebhooksController must reject webhooks missing id/referenceCode');
});

test('Phase 2 Resilience & Observability: Gateway routes, Correlation ID, SQL timeouts, background workers & SMTP backoff', () => {
  const gwCfg = JSON.parse(fs.readFileSync(path.join(srcRoot, 'ApiGateway', 'appsettings.json'), 'utf8'));
  const routes = gwCfg.ReverseProxy?.Routes ?? {};

  assert.equal(routes['bookings-public-lookup-route']?.RateLimiterPolicy, 'public-lookup');
  assert.equal(routes['bookings-public-lookup-route']?.Match?.Path, '/api/bookings/public/lookup');
  assert.equal(routes['guests-public-change-password-route']?.RateLimiterPolicy, 'strict-auth');
  assert.equal(routes['guests-public-change-password-route']?.Match?.Path, '/api/guests/public/me/change-password');
  assert.equal(routes['webhooks-vietqr-route']?.RateLimiterPolicy, 'webhook-ingest');
  assert.equal(routes['webhooks-vietqr-route']?.Match?.Path, '/api/webhooks/vietqr');

  const gwProgram = fs.readFileSync(path.join(srcRoot, 'ApiGateway', 'Program.cs'), 'utf8');
  assert.ok(gwProgram.includes('"public-lookup"'), 'ApiGateway must define public-lookup rate-limiter policy');
  assert.ok(gwProgram.includes('"webhook-ingest"'), 'ApiGateway must define webhook-ingest rate-limiter policy');
  assert.ok(gwProgram.includes('X-Correlation-Id'), 'ApiGateway must propagate X-Correlation-Id');
  assert.ok(gwProgram.includes('WithExposedHeaders("X-Correlation-Id")'), 'ApiGateway CORS must expose X-Correlation-Id');

  const asaMiddleware = fs.readFileSync(
    path.join(srcRoot, 'Services', 'HotelService', 'Hotel.API', 'Middlewares', 'AsaExceptionMiddleware.cs'),
    'utf8'
  );
  assert.ok(asaMiddleware.includes('case KeyNotFoundException'), 'AsaExceptionMiddleware must map KeyNotFoundException to 404');
  assert.ok(asaMiddleware.includes('traceId = context.TraceIdentifier'), 'AsaExceptionMiddleware must include traceId in error payloads');
  assert.ok(asaMiddleware.includes('unauthorizedAccessEx.Message'), 'AsaExceptionMiddleware must surface specific UnauthorizedAccessException messages');

  const posMiddleware = fs.readFileSync(
    path.join(srcRoot, 'Services', 'FoodOrderService', 'FoodOrder.API', 'Middleware', 'PosExceptionMiddleware.cs'),
    'utf8'
  );
  assert.ok(posMiddleware.includes('traceId = context.TraceIdentifier'), 'PosExceptionMiddleware must include traceId in error payloads');

  const hotelDi = fs.readFileSync(
    path.join(srcRoot, 'Services', 'HotelService', 'Hotel.Infrastructure', 'DependencyInjection.cs'),
    'utf8'
  );
  assert.ok(hotelDi.includes('CommandTimeout(30)'), 'HotelDbContext must set SQL CommandTimeout(30)');
  assert.ok(
    !hotelDi.includes('sqlOptions.EnableRetryOnFailure'),
    'HotelDbContext must NOT enable EnableRetryOnFailure because UnitOfWork uses explicit BeginTransactionAsync'
  );
  assert.ok(hotelDi.includes('RefreshTokenCleanupWorker'), 'Hotel.Infrastructure must register RefreshTokenCleanupWorker');

  const posProgram = fs.readFileSync(
    path.join(srcRoot, 'Services', 'FoodOrderService', 'FoodOrder.API', 'Program.cs'),
    'utf8'
  );
  assert.ok(posProgram.includes('CommandTimeout(30)'), 'PosDbContext must set SQL CommandTimeout(30)');
  assert.ok(posProgram.includes('EnableRetryOnFailure'), 'PosDbContext must enable transient SQL retry');
  assert.ok(posProgram.includes('PosFailedSyncRetryWorker'), 'FoodOrder.API must register PosFailedSyncRetryWorker');

  assert.equal(
    fs.existsSync(path.join(srcRoot, 'Services', 'FoodOrderService', 'FoodOrder.API', 'Services', 'PosFailedSyncRetryWorker.cs')),
    true,
    'PosFailedSyncRetryWorker.cs must exist'
  );
  assert.equal(
    fs.existsSync(path.join(srcRoot, 'Services', 'HotelService', 'Hotel.Infrastructure', 'BackgroundJobs', 'RefreshTokenCleanupWorker.cs')),
    true,
    'RefreshTokenCleanupWorker.cs must exist'
  );

  const emailWorker = fs.readFileSync(
    path.join(srcRoot, 'Services', 'HotelService', 'Hotel.Infrastructure', 'Notifications', 'BackgroundEmailService.cs'),
    'utf8'
  );
  assert.ok(emailWorker.includes('SendWithRetryAsync'), 'BackgroundEmailService must retry transient SMTP failures');
  assert.ok(emailWorker.includes('IsTransientSmtpError'), 'BackgroundEmailService must classify transient SMTP errors');
});

