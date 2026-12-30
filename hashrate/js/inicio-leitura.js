/* Páginas de leitura (privacidade e suporte): só aplicam o tema guardado e põem o letreiro. */
import { aplicar } from './ajustes.js';
import { letreiro } from './marca.js';

aplicar();
document.getElementById('logo').innerHTML = letreiro(128);
