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
