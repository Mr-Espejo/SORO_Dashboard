
module.exports = {
  apps: [
    {
      name: "soro-bot-manager",
      script: "./manager.js", // Asumiendo que tendrás un script gestor
      watch: false,
      instances: 1,
      exec_mode: "fork",
      log_date_format: "YYYY-MM-DD HH:mm:ss Z",
      error_file: "./logs/manager-err.log",
      out_file: "./logs/manager-out.log",
    },
    // PM2 también puede gestionar instancias individuales si el manager no lo hace,
    // pero el enfoque de un "manager" que lanza procesos hijos es más robusto.
    // Ejemplo de cómo lanzarías una instancia directamente (no recomendado si usas un manager):
    // {
    //   name: "bot-instance-CLINIC_ID",
    //   script: "./bot-instance.js",
    //   args: "CLINIC_ID",
    //   watch: false,
    //   restart_delay: 5000,
    //   autorestart: true,
    //   log_date_format: "YYYY-MM-DD HH:mm:ss Z",
    //   error_file: "./logs/bot-CLINIC_ID-err.log",
    //   out_file: "./logs/bot-CLINIC_ID-out.log",
    // }
  ],
};

/**
 * CÓMO USAR ESTE ARCHIVO CON PM2
 *
 * 1. Instala PM2 globalmente:
 *    npm install pm2 -g
 *
 * 2. Crea una carpeta de logs:
 *    mkdir logs
 *
 * 3. Inicia el gestor de bots:
 *    pm2 start ecosystem.config.js
 *
 * 4. Para ver los logs en tiempo real:
 *    pm2 logs soro-bot-manager
 *
 * 5. Para hacer que PM2 se inicie con el sistema operativo:
 *    pm2 startup
 *    (Sigue las instrucciones que te dará el comando)
 *
 * 6. Guarda la configuración actual de PM2 para que persista tras reinicios:
 *    pm2 save
 */
