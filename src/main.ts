import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';
import { configureApp } from './app.setup.js';
import { API_DOCS_PATH } from './common/openapi/setup-api-docs.js';
import { appConfig, type AppConfig } from './config/app.config.js';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule, {
    bufferLogs: true,
  });

  const config = app.get<AppConfig>(appConfig.KEY);

  configureApp(app, {
    apiPrefix: config.apiPrefix,
    corsOrigins: config.corsOrigins,
    appName: config.name,
    docsEnabled: config.docsEnabled,
    enableShutdownHooks: true,
  });

  await app.listen(config.port);

  const logger = new Logger('Bootstrap');
  logger.log(
    `${config.name} running on http://localhost:${config.port}/${config.apiPrefix}/v1 (${config.nodeEnv})`,
  );

  if (config.docsEnabled) {
    logger.log(`API docs (Scalar) available at http://localhost:${config.port}${API_DOCS_PATH}`);
  }
}

await bootstrap();
