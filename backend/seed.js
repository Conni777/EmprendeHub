const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const bcrypt = require('bcrypt');

const dbPath = path.resolve(__dirname, '../emprendehub.db');
const db = new sqlite3.Database(dbPath);

const saltRounds = 10;

async function seed() {
  const hash = await bcrypt.hash('123456', saltRounds);

  db.serialize(() => {
    // 1. Usuarios Premium (Emprendedores)
    const premiumUsers = [
      { email: 'premium1@emprendehub.cl', rut: '11111111-1', nombre: 'Tech Master', rol: 'Emprendedor', sus: 'premium' },
      { email: 'premium2@emprendehub.cl', rut: '22222222-2', nombre: 'Ropa Chic', rol: 'Emprendedor', sus: 'premium' },
      { email: 'premium3@emprendehub.cl', rut: '33333333-3', nombre: 'Hogar Express', rol: 'Emprendedor', sus: 'premium' },
    ];

    // 2. Usuarios Estándar (Emprendedores)
    const standardUsers = [
      { email: 'std1@emprendehub.cl', rut: '44444444-4', nombre: 'Gamer Shop', rol: 'Emprendedor', sus: 'gratuito' },
      { email: 'std2@emprendehub.cl', rut: '55555555-5', nombre: 'Moda Vintage', rol: 'Emprendedor', sus: 'gratuito' },
      { email: 'std3@emprendehub.cl', rut: '66666666-6', nombre: 'Jardinería', rol: 'Emprendedor', sus: 'gratuito' },
      { email: 'std4@emprendehub.cl', rut: '77777777-7', nombre: 'Soporte PC', rol: 'Emprendedor', sus: 'gratuito' },
      { email: 'std5@emprendehub.cl', rut: '88888888-8', nombre: 'Muebles Finos', rol: 'Emprendedor', sus: 'gratuito' },
    ];

    // Otros Roles
    const otros = [
      { email: 'cliente@emprendehub.cl', rut: '99999999-9', nombre: 'Juan Cliente', rol: 'Cliente', sus: 'gratuito' },
      { email: 'repartidor@emprendehub.cl', rut: '00000000-0', nombre: 'Moto Express', rol: 'repartidor', sus: 'gratuito' }
    ];

    const allUsers = [...premiumUsers, ...standardUsers, ...otros];

    const insertUser = db.prepare(`INSERT OR IGNORE INTO usuario (email, password, rut, calle, numero, comuna, rol, estado_cuenta, suscripcion) VALUES (?, ?, ?, 'Calle Falsa', 123, 'Santiago', ?, 'activo', ?)`);

    allUsers.forEach(u => {
      insertUser.run(u.email, hash, u.rut, u.rol, u.sus);
    });
    insertUser.finalize();

    // Asumimos IDs 1-3 son Premium, 4-8 Standard, 9 Cliente, 10 Repartidor (si la DB estaba vacía, de lo contrario esto puede variar).
    // Para asegurar la lógica de calificaciones y productos, mejor usar un approach directo.
    // Insertamos Calificaciones
    db.run(`INSERT OR IGNORE INTO calificacion (id_vendedor, id_cliente, estrellas, comentario) VALUES (1, 9, 5, 'Excelente vendedor')`);
    db.run(`INSERT OR IGNORE INTO calificacion (id_vendedor, id_cliente, estrellas, comentario) VALUES (2, 9, 5, 'Muy rápido')`);
    db.run(`INSERT OR IGNORE INTO calificacion (id_vendedor, id_cliente, estrellas, comentario) VALUES (3, 9, 4, 'Todo bien')`);
    db.run(`INSERT OR IGNORE INTO calificacion (id_vendedor, id_cliente, estrellas, comentario) VALUES (4, 9, 3, 'Regular')`);
    db.run(`INSERT OR IGNORE INTO calificacion (id_vendedor, id_cliente, estrellas, comentario) VALUES (5, 9, 4, 'Buen producto pero demoró')`);
    db.run(`INSERT OR IGNORE INTO calificacion (id_vendedor, id_cliente, estrellas, comentario) VALUES (6, 9, 4, 'Me gusta')`);

    // Insertamos Productos y Servicios
    const insertProd = db.prepare(`INSERT OR IGNORE INTO producto (nombre, precio, stock, categoria_id_categoria, proveedor_id_proveedor, usuario_id_usuario, tipo, condicion, tipo_venta) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`);

    // Productos (Nuevos y Usados)
    insertProd.run('Notebook HP ProBook', 500000, '5', 1, 1, 1, 'Producto', 'nuevo', 'directa');
    insertProd.run('Silla Gamer Usada', 45000, '1', 2, 2, 2, 'Producto', 'poco_usado', 'directa');
    insertProd.run('iPhone 11', 250000, '1', 1, 1, 3, 'Producto', 'muy_usado', 'directa');
    insertProd.run('Zapatillas Nike', 60000, '10', 3, 3, 4, 'Producto', 'nuevo', 'directa');
    insertProd.run('Consola PS4 Usada', 150000, '1', 1, 1, 5, 'Producto', 'poco_usado', 'directa');

    // Servicios
    insertProd.run('Niñera Fines de Semana', 3000, 'Disponibilidad: Fin de Semana', 4, 4, 6, 'Servicio', 'nuevo', 'directa');
    insertProd.run('Soporte Técnico PC', 15000, 'Lunes a Viernes', 1, 1, 7, 'Servicio', 'nuevo', 'directa');
    insertProd.run('Gasfitería Express', 25000, 'Lunes a Domingo', 2, 2, 8, 'Servicio', 'nuevo', 'directa');

    insertProd.finalize();

    console.log('Seed Data insertado correctamente!');
  });
}

seed();
