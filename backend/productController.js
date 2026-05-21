const db = require('./database');

const getProductos = (req, res) => {
  const query = `
    SELECT 
      p.id_producto,
      p.nombre AS nombre_producto,
      p.precio,
      p.stock,
      p.usuario_id_usuario,
      p.tipo,
      p.condicion,
      p.tipo_venta,
      p.precio_base_subasta,
      p.descripcion,
      p.imagen_url,
      c.nombre AS nombre_categoria,
      pr.nombre_empresa AS nombre_proveedor,
      u.suscripcion,
      (SELECT AVG(estrellas) FROM calificacion WHERE id_vendedor = p.usuario_id_usuario) AS promedio_estrellas
    FROM producto p
    LEFT JOIN categoria c ON p.categoria_id_categoria = c.id_categoria
    LEFT JOIN proveedor pr ON p.proveedor_id_proveedor = pr.id_proveedor
    INNER JOIN usuario u ON p.usuario_id_usuario = u.id_usuario
    ORDER BY u.suscripcion DESC, (SELECT AVG(estrellas) FROM calificacion WHERE id_vendedor = p.usuario_id_usuario) DESC;
  `;

  db.all(query, [], (err, rows) => {
    if (err) {
      console.error('Error al obtener productos:', err);
      return res.status(500).json({ error: 'Error interno al consultar productos' });
    }

    res.status(200).json({
      message: 'Productos obtenidos con éxito',
      data: rows
    });
  });
};

const createProducto = (req, res) => {
  const { nombre, precio, stock, categoria_id_categoria, proveedor_id_proveedor, usuario_id_usuario, tipo, condicion, tipo_venta, precio_base_subasta, descripcion } = req.body;
  
  if (!nombre || precio === undefined || stock === undefined || !categoria_id_categoria || !usuario_id_usuario) {
    return res.status(400).json({ error: 'Faltan datos del producto o usuario' });
  }

  const imagen_url = req.files && req.files.length > 0 ? req.files.map(f => f.filename).join(';') : null;
  // Si no se selecciona proveedor, usamos el ID 5 (Sin Proveedor / Venta Directa) para cumplir con el NOT NULL de la DB
  const provId = (proveedor_id_proveedor === '' || proveedor_id_proveedor === 'null' || !proveedor_id_proveedor) ? 5 : proveedor_id_proveedor;

  const query = `
    INSERT INTO producto (nombre, precio, stock, categoria_id_categoria, proveedor_id_proveedor, usuario_id_usuario, tipo, condicion, tipo_venta, precio_base_subasta, descripcion, imagen_url) 
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `;
  const tipoFinal = tipo || 'Producto';
  const condFinal = condicion || 'nuevo';
  const ventaFinal = tipo_venta || 'directa';

  db.run(query, [nombre, precio, stock, categoria_id_categoria, provId, usuario_id_usuario, tipoFinal, condFinal, ventaFinal, precio_base_subasta || null, descripcion || null, imagen_url], function(err) {
    if (err) {
      console.error('Error al crear producto:', err);
      return res.status(500).json({ error: 'Error al crear producto' });
    }
    res.status(201).json({ message: 'Producto creado', id: this.lastID });
  });
};

const updateProducto = (req, res) => {
  const { id } = req.params;
  const { precio, stock, usuario_id_usuario } = req.body;

  if (precio === undefined || stock === undefined || !usuario_id_usuario) {
    return res.status(400).json({ error: 'Faltan datos para actualizar (precio, stock, usuario)' });
  }

  // Asegurarnos de que el usuario que edita sea el dueño
  const query = 'UPDATE producto SET precio = ?, stock = ? WHERE id_producto = ? AND usuario_id_usuario = ?';
  db.run(query, [precio, stock, id, usuario_id_usuario], function(err) {
    if (err) return res.status(500).json({ error: 'Error al actualizar producto' });
    if (this.changes === 0) return res.status(403).json({ error: 'No autorizado o producto no encontrado' });
    res.status(200).json({ message: 'Producto actualizado correctamente' });
  });
};

const deleteProducto = (req, res) => {
  const { id } = req.params;
  // Podríamos recibir usuario_id_usuario también por seguridad, pero asumimos que el front ya filtró,
  // aunque lo ideal es proteger el endpoint completo validando la propiedad o con middlewares.
  const query = 'DELETE FROM producto WHERE id_producto = ?';
  db.run(query, [id], function(err) {
    if (err) return res.status(500).json({ error: 'Error al eliminar producto' });
    if (this.changes === 0) return res.status(404).json({ error: 'Producto no encontrado' });
    res.status(200).json({ message: 'Producto eliminado correctamente' });
  });
};

const createPedido = (req, res) => {
  const { id_producto, cantidad, total, usuario_id_usuario, metodo_envio } = req.body;
  if (!id_producto || !cantidad || !total || !usuario_id_usuario) {
    return res.status(400).json({ error: 'Faltan datos para realizar la compra' });
  }

  // Transacción ACID
    db.serialize(() => {
    db.run('BEGIN TRANSACTION');

    const envioFinal = metodo_envio || 'Uber_Express_Local';

    const queryPedido = `
      INSERT INTO pedido (fecha, total, estado, usuario_id_usuario, estado_pago, metodo_envio)
      VALUES (datetime('now'), ?, 'Pagado', ?, 'en_garantia', ?)
    `;
    
    db.run(queryPedido, [total, usuario_id_usuario, envioFinal], function(err) {
      if (err) {
        db.run('ROLLBACK');
        return res.status(500).json({ error: 'Error al procesar el pedido maestro' });
      }
      
      const pedidoId = this.lastID;
      const queryDetalle = `
        INSERT INTO detalle_pedido (cantidad, precio_unitario, pedido_id_pedido, producto_id_producto)
        VALUES (?, ?, ?, ?)
      `;
      
      db.run(queryDetalle, [cantidad, total/cantidad, pedidoId, id_producto], function(err2) {
        if (err2) {
          db.run('ROLLBACK');
          return res.status(500).json({ error: 'Error al procesar los detalles' });
        }
        
        // Reducir Stock
        const queryStock = 'UPDATE producto SET stock = stock - ? WHERE id_producto = ?';
        db.run(queryStock, [cantidad, id_producto], function(err3) {
          if (err3) {
            db.run('ROLLBACK');
            return res.status(500).json({ error: 'Error al actualizar stock' });
          }

          db.run('COMMIT', (err4) => {
            if (err4) {
              db.run('ROLLBACK');
              return res.status(500).json({ error: 'Error al confirmar la transacción' });
            }
            res.status(201).json({ message: 'Compra realizada con éxito y stock actualizado.' });
          });
        });
      });
    });
  });
};

const liberarPedido = (req, res) => {
  const { id } = req.params;
  const query = "UPDATE pedido SET estado_pago = 'liberado' WHERE id_pedido = ?";
  db.run(query, [id], function(err) {
    if (err) return res.status(500).json({ error: 'Error al liberar el pago' });
    if (this.changes === 0) return res.status(404).json({ error: 'Pedido no encontrado' });
    res.status(200).json({ message: 'Pago liberado exitosamente, dinero transferido al vendedor.' });
  });
};

const createMensaje = (req, res) => {
  const { id_producto, id_cliente, id_vendedor, monto_ofrecido, mensaje } = req.body;
  if (!id_producto || !id_cliente || !id_vendedor) {
    return res.status(400).json({ error: 'Faltan datos para el mensaje' });
  }
  const query = `INSERT INTO oferta_chat (id_producto, id_cliente, id_vendedor, monto_ofrecido, mensaje) VALUES (?, ?, ?, ?, ?)`;
  db.run(query, [id_producto, id_cliente, id_vendedor, monto_ofrecido || null, mensaje || ''], function(err) {
    if (err) return res.status(500).json({ error: 'Error al enviar mensaje' });
    res.status(201).json({ message: 'Mensaje enviado correctamente' });
  });
};

const getMensajes = (req, res) => {
  const { id_usuario, rol } = req.query;
  if (!id_usuario || !rol) return res.status(400).json({ error: 'Faltan parámetros' });

  let query = `
    SELECT m.*, p.nombre AS nombre_producto, u.email AS email_otro 
    FROM oferta_chat m
    JOIN producto p ON m.id_producto = p.id_producto
    JOIN usuario u ON (CASE WHEN m.id_cliente = ? THEN m.id_vendedor ELSE m.id_cliente END) = u.id_usuario
  `;
  
  if (rol === 'Cliente') {
    query += ` WHERE m.id_cliente = ?`;
  } else {
    query += ` WHERE m.id_vendedor = ?`;
  }

  db.all(query, [id_usuario, id_usuario], (err, rows) => {
    if (err) return res.status(500).json({ error: 'Error al obtener mensajes' });
    res.status(200).json({ data: rows });
  });
};

const getPedidos = (req, res) => {
  const query = `
    SELECT p.*, prod.nombre AS nombre_producto, u.email AS email_cliente, u.comuna
    FROM pedido p
    JOIN detalle_pedido dp ON p.id_pedido = dp.pedido_id_pedido
    JOIN producto prod ON dp.producto_id_producto = prod.id_producto
    JOIN usuario u ON p.usuario_id_usuario = u.id_usuario
  `;
  db.all(query, [], (err, rows) => {
    if (err) return res.status(500).json({ error: 'Error al obtener pedidos' });
    res.status(200).json({ data: rows });
  });
};

const responderOferta = (req, res) => {
  const { id } = req.params;
  const { estado } = req.body; // 'aceptada' o 'rechazada'
  if (!['aceptada', 'rechazada'].includes(estado)) {
    return res.status(400).json({ error: 'Estado inválido' });
  }

  const query = `UPDATE oferta_chat SET estado_oferta = ? WHERE id_oferta = ?`;
  db.run(query, [estado, id], function(err) {
    if (err) return res.status(500).json({ error: 'Error al actualizar oferta' });
    res.status(200).json({ message: `Oferta ${estado} con éxito` });
  });
};

const getSOCAlertas = (req, res) => {
  db.all('SELECT * FROM sos_alerta ORDER BY id_alerta DESC', [], (err, rows) => {
    if (err) return res.status(500).json({ error: 'Error al obtener alertas SOC' });
    res.status(200).json({ data: rows });
  });
};

const createSOCAlerta = (req, res) => {
  const { tipo_incidente, nombre_victima, rol_victima, ubicacion } = req.body;
  if (!tipo_incidente || !nombre_victima || !rol_victima) {
    return res.status(400).json({ error: 'Faltan campos obligatorios para alerta SOS' });
  }
  const query = 'INSERT INTO sos_alerta (tipo_incidente, nombre_victima, rol_victima, ubicacion) VALUES (?, ?, ?, ?)';
  db.run(query, [tipo_incidente, nombre_victima, rol_victima, ubicacion || '📍 Ubicación no disponible'], function(err) {
    if (err) return res.status(500).json({ error: 'Error al registrar alerta SOS' });
    res.status(201).json({ message: 'Alerta SOS registrada', id: this.lastID });
  });
};

const getSOCListaNegra = (req, res) => {
  db.all('SELECT * FROM lista_negra ORDER BY fecha_baneo DESC', [], (err, rows) => {
    if (err) return res.status(500).json({ error: 'Error al obtener lista negra' });
    res.status(200).json({ data: rows });
  });
};

const getSOCTickets = (req, res) => {
  db.all('SELECT * FROM tickets_soporte ORDER BY id_ticket DESC', [], (err, rows) => {
    if (err) return res.status(500).json({ error: 'Error al obtener tickets de soporte' });
    res.status(200).json({ data: rows });
  });
};

module.exports = {
  getProductos,
  createProducto,
  updateProducto,
  deleteProducto,
  createPedido,
  liberarPedido,
  createMensaje,
  getMensajes,
  getPedidos,
  responderOferta,
  getSOCAlertas,
  createSOCAlerta,
  getSOCListaNegra,
  getSOCTickets
};
