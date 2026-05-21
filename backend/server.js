const express = require('express');
const cors = require('cors');
const path = require('path');
const multer = require('multer');
const authController = require('./authController');
const productController = require('./productController');

const app = express();

// Configuración de Multer para subida de archivos
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, 'uploads/'),
  filename: (req, file, cb) => cb(null, Date.now() + '-' + file.originalname)
});
const upload = multer({ storage });

// Middlewares
app.use(cors());
app.use(express.json());
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));
app.use(express.static(path.join(__dirname, '../frontend')));

// Rutas de API con Multer
app.post('/api/login', authController.login);
app.post('/api/register', upload.fields([
  { name: 'foto_licencia', maxCount: 1 },
  { name: 'foto_papeles', maxCount: 1 }
]), authController.register);

app.get('/api/productos', productController.getProductos);
app.post('/api/productos', upload.array('imagenes', 5), productController.createProducto);
app.put('/api/productos/:id', productController.updateProducto);
app.delete('/api/productos/:id', productController.deleteProducto);
app.post('/api/pedidos', productController.createPedido);
app.get('/api/pedidos', productController.getPedidos);

app.post('/api/pedidos/:id/liberar', productController.liberarPedido);

app.get('/api/mensajes', productController.getMensajes);
app.post('/api/mensajes', productController.createMensaje);
app.post('/api/mensajes/:id/responder', productController.responderOferta);

// Endpoints SOC (Centro de Operaciones de Seguridad)
app.get('/api/soc/alertas', productController.getSOCAlertas);
app.post('/api/soc/alertas', productController.createSOCAlerta);
app.get('/api/soc/lista_negra', productController.getSOCListaNegra);
app.get('/api/soc/tickets', productController.getSOCTickets);

// Iniciar Servidor
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Servidor Backend corriendo en http://localhost:${PORT}`);
});
