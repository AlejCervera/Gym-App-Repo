-- Fase 9i2: el entrenador con IA.

-- Cupo diario de consultas a la IA, por persona y día.
CREATE TABLE ia_usos (
    usuario_id INTEGER NOT NULL REFERENCES usuarios (id) ON DELETE CASCADE,
    fecha DATE NOT NULL,
    usos INTEGER NOT NULL DEFAULT 0 CHECK (usos >= 0),
    PRIMARY KEY (usuario_id, fecha)
);

-- Comentario del entrenador al acabar el entreno: se genera una vez y se guarda.
ALTER TABLE entrenamientos ADD COLUMN comentario TEXT CHECK (length(comentario) BETWEEN 1 AND 600);

-- «Máquina ocupada»: un ejercicio de la rutina cambiado por otro solo ese día.
CREATE TABLE sustituciones_dia (
    usuario_id INTEGER NOT NULL REFERENCES usuarios (id) ON DELETE CASCADE,
    rutina_id INTEGER NOT NULL REFERENCES rutinas (id) ON DELETE CASCADE,
    fecha DATE NOT NULL,
    original_id INTEGER NOT NULL REFERENCES ejercicios (id) ON DELETE CASCADE,
    nuevo_id INTEGER NOT NULL REFERENCES ejercicios (id) ON DELETE CASCADE,
    PRIMARY KEY (usuario_id, rutina_id, fecha, original_id)
);
