/** Starts the app as it runs on Databricks: the API and the built screen. */
import http from 'node:http';
import { createApp } from './app.ts';
import { createServices, serve } from './services.ts';

const services = await createServices(process.env, import.meta.dirname);
serve(http.createServer(createApp(services)), services);
