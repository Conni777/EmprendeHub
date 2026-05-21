const sqlite3 = require('sqlite3').verbose();
const path = require('path');

// La base de datos está un nivel arriba de la carpeta backend, en la raíz del proyecto
const dbPath = path.resolve(__dirname, '../emprendehub.db');

const db = new sqlite3.Database(dbPath, (err) => {
  if (err) {
    console.error('Error al conectar con la base de datos SQLite:', err.message);
  } else {
    console.log('Conexión exitosa a la base de datos EmprendeHub_Local');
    // Activar soporte para claves foráneas (Foreign Keys) en SQLite
    db.run('PRAGMA foreign_keys = ON', (err) => {
      if (err) console.error('Error al activar Foreign Keys:', err.message);
    });

    // 3FN: Poblar Categorías y Proveedores si no existen (Integridad de DB)
    db.serialize(() => {
      db.run(`INSERT OR IGNORE INTO categoria (id_categoria, nombre) VALUES 
        (1, 'Electrónica'), (2, 'Hogar'), (3, 'Ropa'), (4, 'Alimentos')`);
        
      db.run(`INSERT OR IGNORE INTO proveedor (id_proveedor, nombre_empresa, rut_empresa) VALUES 
        (1, 'Tech Store', '1-1'), (2, 'Eco Distribuidora', '2-2'), (3, 'Moda Mayorista S.A.', '3-3'), (4, 'Super Alimentos Chile', '4-4'), (5, 'Venta Directa / Artesanal', '0-0')`);

      // NUEVAS TABLAS DE CIBERSEGURIDAD
      db.run(`CREATE TABLE IF NOT EXISTS lista_negra (
        rut_bloqueado TEXT PRIMARY KEY,
        motivo TEXT,
        fecha_baneo DATETIME
      )`);

      db.run(`CREATE TABLE IF NOT EXISTS sos_alerta (
        id_alerta INTEGER PRIMARY KEY AUTOINCREMENT,
        tipo_incidente TEXT,
        nombre_victima TEXT,
        rol_victima TEXT,
        ubicacion TEXT,
        fecha DATETIME DEFAULT CURRENT_TIMESTAMP
      )`);

      db.run(`CREATE TABLE IF NOT EXISTS tickets_soporte (
        id_ticket INTEGER PRIMARY KEY AUTOINCREMENT,
        nombre_usuario TEXT,
        correo TEXT,
        mensaje TEXT,
        estado TEXT DEFAULT 'abierto',
        fecha DATETIME DEFAULT CURRENT_TIMESTAMP
      )`);

      // Seeding inmutable SOC role & incidents data
      const bcrypt = require('bcrypt');
      const socHash = bcrypt.hashSync('123456', 10);
      db.run(`INSERT OR IGNORE INTO usuario (email, password, rut, calle, numero, comuna, rol, estado_cuenta, suscripcion)
        VALUES ('seguridad@emprendehub.cl', ?, '99.999.999-S', 'Av. Alemania', 123, 'Los Ángeles', 'SOC', 'activo', 'premium')`, [socHash]);

      db.run(`INSERT OR IGNORE INTO lista_negra (rut_bloqueado, motivo, fecha_baneo) VALUES
        ('12.345.678-9', 'Ataque de fuerza bruta (Brute Force) reiterado en login', '2026-05-15 14:32:00'),
        ('19.876.543-2', 'Intento de phishing detectado por IA de Mediación', '2026-05-17 09:12:00'),
        ('15.555.555-K', 'Múltiples contracargos fraudulentos reportados por Escrow', '2026-05-18 01:22:00')`);

      db.run(`INSERT OR IGNORE INTO tickets_soporte (id_ticket, nombre_usuario, correo, mensaje, estado) VALUES
        (1, 'Constanza Emprendedora', 'constanza@emprendehub.cl', 'Sospecha de Phishing: Recibí un correo falso de soporte solicitando mis claves de acceso.', 'abierto'),
        (2, 'Juan Cliente', 'cliente@emprendehub.cl', 'Intento de Estafa: El proveedor Tech Store solicita pagos externos fuera del sistema de Escrow.', 'abierto')`);

      db.run(`INSERT OR IGNORE INTO sos_alerta (id_alerta, tipo_incidente, nombre_victima, rol_victima, ubicacion) VALUES
        (1, 'Intento de Robo de Cuenta', 'Juan Cliente', 'Cliente', '📍 Av. Ricardo Vicuña, Los Ángeles'),
        (2, 'Emergencia Física', 'Moto Express', 'Conductor', '📍 Av. Alemania, Los Ángeles')`);

      db.run(`CREATE TABLE IF NOT EXISTS calificacion (
        id_calificacion INTEGER PRIMARY KEY AUTOINCREMENT,
        id_vendedor INTEGER,
        id_cliente INTEGER,
        estrellas INTEGER,
        comentario TEXT,
        FOREIGN KEY(id_vendedor) REFERENCES usuario(id_usuario),
        FOREIGN KEY(id_cliente) REFERENCES usuario(id_usuario)
      )`);

      db.run(`CREATE TABLE IF NOT EXISTS subasta_puja (
        id_puja INTEGER PRIMARY KEY AUTOINCREMENT,
        id_producto INTEGER,
        id_cliente INTEGER,
        monto_pujado INTEGER,
        fecha_puja DATETIME,
        FOREIGN KEY(id_producto) REFERENCES producto(id_producto),
        FOREIGN KEY(id_cliente) REFERENCES usuario(id_usuario)
      )`);

      db.run(`CREATE TABLE IF NOT EXISTS oferta_chat (
        id_oferta INTEGER PRIMARY KEY AUTOINCREMENT,
        id_producto INTEGER,
        id_cliente INTEGER,
        id_vendedor INTEGER,
        monto_ofrecido INTEGER,
        mensaje TEXT,
        estado_oferta TEXT DEFAULT 'pendiente',
        fecha DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY(id_producto) REFERENCES producto(id_producto),
        FOREIGN KEY(id_cliente) REFERENCES usuario(id_usuario),
        FOREIGN KEY(id_vendedor) REFERENCES usuario(id_usuario)
      )`);

      // ALTER EXISTING TABLES
      const alters = [
        "ALTER TABLE usuario ADD COLUMN estado_cuenta TEXT DEFAULT 'activo'",
        "ALTER TABLE usuario ADD COLUMN suscripcion TEXT DEFAULT 'gratuito'",
        "ALTER TABLE usuario ADD COLUMN tipo_vehiculo TEXT",
        "ALTER TABLE usuario ADD COLUMN foto_licencia TEXT",
        "ALTER TABLE usuario ADD COLUMN foto_papeles TEXT",
        "ALTER TABLE producto ADD COLUMN condicion TEXT DEFAULT 'nuevo'",
        "ALTER TABLE producto ADD COLUMN tipo_venta TEXT DEFAULT 'directa'",
        "ALTER TABLE producto ADD COLUMN precio_base_subasta INTEGER",
        "ALTER TABLE producto ADD COLUMN descripcion TEXT",
        "ALTER TABLE producto ADD COLUMN imagen_url TEXT",
        "ALTER TABLE pedido ADD COLUMN estado_pago TEXT DEFAULT 'en_garantia'",
        "ALTER TABLE pedido ADD COLUMN metodo_envio TEXT DEFAULT 'Uber_Express_Local'",
        "ALTER TABLE oferta_chat ADD COLUMN id_vendedor INTEGER",
        "ALTER TABLE oferta_chat ADD COLUMN mensaje TEXT",
        "ALTER TABLE oferta_chat ADD COLUMN estado_oferta TEXT DEFAULT 'pendiente'"
      ];
      alters.forEach(query => {
        db.run(query, (err) => {
          // Si la columna ya existe, SQLite lanzará un error que podemos ignorar
        });
      });
    });
  }
});

module.exports = db;
