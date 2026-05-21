const db = require('./database');
const bcrypt = require('bcrypt');

const login = (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) {
    return res.status(400).json({ error: 'Faltan credenciales (email y password son requeridos)' });
  }

  // Buscar el usuario por su email
  const query = 'SELECT * FROM usuario WHERE email = ?';
  db.get(query, [email], async (err, usuario) => {
    if (err) {
      console.error('Error al consultar usuario:', err);
      return res.status(500).json({ error: 'Error interno del servidor' });
    }

    if (!usuario) {
      console.log(`Login fallido: Usuario ${email} no encontrado`);
      return res.status(401).json({ error: 'Usuario no encontrado o credenciales inválidas' });
    }

    // Verificar si la cuenta está activa (Ciberseguridad)
    if (usuario.estado_cuenta && usuario.estado_cuenta !== 'activo') {
      return res.status(403).json({ error: 'Acceso denegado: La cuenta está ' + usuario.estado_cuenta });
    }

    try {
      // Comparar el password ingresado (texto plano) con el hash en la DB
      const passwordMatch = await bcrypt.compare(password, usuario.password);

      if (passwordMatch) {
        // En un caso real, aquí se generaría un token JWT
        // Para este avance, devolvemos un éxito con datos básicos
        res.status(200).json({
          message: 'Login exitoso',
          user: {
            id: usuario.id_usuario,
            email: usuario.email,
            rut: usuario.rut,
            comuna: usuario.comuna,
            rol: usuario.rol,
            suscripcion: usuario.suscripcion || 'gratuita'
          }
        });
      } else {
        console.log(`Login fallido: Contraseña incorrecta para ${email}`);
        res.status(401).json({ error: 'Credenciales inválidas' });
      }
    } catch (error) {
      console.error('Error al verificar password:', error);
      res.status(500).json({ error: 'Error al procesar la autenticación' });
    }
  });
};

const register = async (req, res) => {
  const { email, password, rut, calle, numero, comuna, rol, tipo_vehiculo } = req.body;

  if (!email || !password || !rut || !calle || !numero || !comuna || !rol) {
    return res.status(400).json({ error: 'Todos los campos son obligatorios' });
  }

  // 1. Validar lista negra
  db.get('SELECT * FROM lista_negra WHERE rut_bloqueado = ?', [rut], async (err, row) => {
    if (err) return res.status(500).json({ error: 'Error interno del servidor' });
    if (row) return res.status(403).json({ error: 'Registro denegado: RUT en Lista Negra (' + row.motivo + ')' });

    // 2. Eliminación lógica de perfil anterior
    const logicaSQL = `UPDATE usuario SET estado_cuenta = 'suspendido', email = email || '_baneado_' || ?, rut = rut || '_baneado_' || ? WHERE rut = ? OR email = ?`;
    db.run(logicaSQL, [Date.now(), Date.now(), rut, email], async (errUpdate) => {
      if (errUpdate) console.error('Aviso: No se pudo actualizar usuario previo:', errUpdate);

      try {
        const saltRounds = 10;
        const hash = await bcrypt.hash(password, saltRounds);

        // Rutas de archivos para repartidor
        const foto_licencia = req.files && req.files['foto_licencia'] ? req.files['foto_licencia'][0].path : null;
        const foto_papeles = req.files && req.files['foto_papeles'] ? req.files['foto_papeles'][0].path : null;

        const query = `
          INSERT INTO usuario (email, password, rut, calle, numero, comuna, rol, tipo_vehiculo, foto_licencia, foto_papeles)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `;
        db.run(query, [email, hash, rut, calle, numero, comuna, rol, tipo_vehiculo || null, foto_licencia, foto_papeles], function(errInsert) {
          if (errInsert) {
            console.error('Error en el registro:', errInsert);
            return res.status(500).json({ error: 'Error al crear el usuario' });
          }
          res.status(201).json({ message: 'Usuario registrado exitosamente', id: this.lastID });
        });
      } catch (error) {
        console.error('Error en bcrypt:', error);
        res.status(500).json({ error: 'Error en el servidor' });
      }
    });
  });
};

module.exports = {
  login,
  register
};
