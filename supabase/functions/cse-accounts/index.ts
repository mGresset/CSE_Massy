// Les requêtes publiques enregistrent une intention. Seule la base choisit les destinataires.
import { createHandler } from './handler.js';
declare const EdgeRuntime: { waitUntil(task: Promise<void>): void };
Deno.serve(createHandler(Deno.env.toObject(), fetch, (work: Promise<void>) => EdgeRuntime.waitUntil(work)));

