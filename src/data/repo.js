import { firebaseConfig, hayFirebase } from '../config.js';
import { crearFirebaseRepo } from './firebaseRepo.js';
import { crearLocalRepo } from './localRepo.js';

export const repo = hayFirebase ? crearFirebaseRepo(firebaseConfig) : crearLocalRepo();
