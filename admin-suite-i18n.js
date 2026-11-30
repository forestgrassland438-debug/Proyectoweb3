/* UI vocabulary only. Player names, mission content, addresses and form values are never translated. */
(function (root) {
  'use strict';
  const pairs = `
Blockchain|Blockchain
Players & accounts|Jugadores y cuentas
Manage players, farming, economy and rankings, and the private directory of wallets, names, verified emails, login methods and activity.|Gestiona jugadores, cultivos, economía y clasificaciones, y el directorio privado de carteras, nombres, correos verificados, métodos de acceso y actividad.
Supervisor & treasuries|Supervisor y tesoros
Two treasuries, protected reserves, the automatic supervisor, payment review, price limits and Gold top-ups; the circular treasury and the coin drops for free and VIP players.|Dos tesoros, reservas protegidas, el supervisor automático, la revisión de pagos, los límites de precio y las recargas de Oro; el tesoro circular y las monedas que sueltan los monstruos a jugadores free y VIP.
Items, prices & tables|Objetos, precios y tablas
Shop and P2P prices with inflation and demand, default prices in Gold, Silver or Bronze; plants, levels and tables; global table capacity and respawn.|Precios de la tienda y del P2P con la inflación y la demanda, precios por defecto en Oro, Plata o Bronce; plantas, niveles y tablas; capacidad global de las tablas y reaparición.
Shop & P2P prices|Precios de la tienda y del P2P
Crops & tables|Cultivos y tablas
Chain backup|Respaldo en la cadena
Tutorial, skills, missions, ranking, friends, invites and Lands kept on the contract, plus encrypted private messages, Google sign-in wallets and profiles; compare, restore and recover after a wipe.|Tutorial, habilidades, misiones, ranking, amigos, invitados y Lands guardados en el contrato, más los privados, las carteras del inicio con Google y las fichas cifrados; comparar, restaurar y recuperar tras un borrado.
Sections of this tool|Secciones de esta herramienta
Blockchain · Accounts|Blockchain · Cuentas
Tutorial, skills, missions, ranking, friends, invites and Lands are kept on the contract so a backend wipe loses nothing.|El tutorial, las habilidades, las misiones, el ranking, los amigos, los invitados y las Lands se guardan en el contrato para que un borrado del servidor no pierda nada.
Open chain backup ↗|Abrir respaldo en la cadena ↗
Open economy & treasuries ↗|Abrir economía y tesoros ↗
players|jugadores
transactions|transacciones
Last error|Último error
Accounts are kept on the contract; private messages, Google wallets and profiles go in the encrypted anchor.|Las cuentas se guardan en el contrato; los privados, las carteras de Google y las fichas van en el ancla cifrada.
Accounts are kept on the contract. The encrypted anchor has no key yet (GF_RESPALDO_CLAVE).|Las cuentas se guardan en el contrato. El ancla cifrada aún no tiene clave (GF_RESPALDO_CLAVE).
The game server does not have this module yet: upload the new server2.js and cuenta-en-cadena.js.|El servidor del juego aún no tiene este módulo: sube el nuevo server2.js y cuenta-en-cadena.js.
The game server does not have this module yet.|El servidor del juego aún no tiene este módulo.
Upload the new server2.js and cuenta-en-cadena.js to the backend and restart it.|Sube el nuevo server2.js y cuenta-en-cadena.js al backend y reinícialo.
Blockchain · Counters|Blockchain · Contadores
Contract counters|Contadores del contrato
Accounts created and mined transactions are written to the contract itself, in batches every 10 minutes, so a database wipe does not lose them.|Las cuentas creadas y las transacciones minadas se escriben en el propio contrato, por lotes cada 10 minutos, así que un borrado de la base de datos no las pierde.
Accounts created|Cuentas creadas
Mined transactions|Transacciones minadas
Successful|Exitosas
Reverted|Revertidas
Batches written|Lotes escritos
Batches every|Lotes cada
Batches paused|Lotes en pausa
Write now|Escribir ahora
Writing…|Escribiendo…
View the last batch|Ver el último lote
Invoice|Factura
Counted up to block|Contado hasta el bloque
Next batch|Próximo lote
in the next batch|en el próximo lote
Waiting for the next batch|Esperando al próximo lote
Waiting for receipts|Esperando recibos
accounts|cuentas
Not written yet|Aún sin escribir
The first batch creates the counters invoice on the contract.|El primer lote crea la factura de los contadores en el contrato.
Database · not on the contract yet|Base de datos · aún no está en el contrato
Written to the contract.|Escrito en el contrato.
Nothing new to write.|No hay nada nuevo que escribir.
Another server is writing the counters right now.|Otro servidor está escribiendo los contadores ahora mismo.
The contract is not configured on the server.|El contrato no está configurado en el servidor.
The counters invoice on the contract is damaged; nothing is written over it.|La factura de los contadores del contrato está dañada; no se escribe encima.
The game server does not have the counters yet: upload the new server2.js and cuenta-en-cadena.js.|El servidor del juego aún no tiene los contadores: sube el nuevo server2.js y cuenta-en-cadena.js.
The counters could not be read.|No se pudieron leer los contadores.
The counters could not be written.|No se pudieron escribir los contadores.
Grassland Forest · Administration|Grassland Forest · Administración
This section requires an administrator session verified by the server.|Este apartado exige una sesión de administrador verificada por el servidor.
Connect administrator|Conectar administrador
Grassland Forest · Control center|Grassland Forest · Centro de control
Each player's account kept on the same contract, so a backend wipe loses nothing: tutorial, skills, missions, ranking, friends, invites, what they built on their Lands, and (encrypted) private messages, the Google sign-in wallet and the account profile.|La cuenta de cada jugador guardada en el mismo contrato, para que un borrado del servidor no pierda nada: tutorial, habilidades, misiones, ranking, amigos, invitados, lo construido en sus Lands y (cifrados) los privados, la cartera del inicio con Google y la ficha de la cuenta.
Tables on the contract|Tablas en el contrato
Created automatically the first time they are needed, like exp. Only the server can write them: the relay refuses any cta_ table coming from a browser.|Se crean solas la primera vez que hacen falta, como exp. Solo las escribe el servidor: el relay rechaza cualquier tabla cta_ que venga de un navegador.
Data|Dato
On the contract|En el contrato
Saving fees|Ahorro de comisiones
Nothing is written if nothing changed. What changes often waits a minimum time between transactions; relations (friends, invites, Lands) are one transaction each; large data goes in batches.|Nada se escribe si nada cambió. Lo que cambia a menudo espera un tiempo mínimo entre transacciones; las relaciones (amigos, invitados, Lands) son una transacción cada una; lo grande va en lotes.
Backup active|Respaldo activo
Encrypted anchor active|Ancla cifrada activa
Skills: minutes between writes|Habilidades: minutos entre escrituras
Missions: minutes between writes|Misiones: minutos entre escrituras
Ranking: minutes between writes|Ranking: minutos entre escrituras
Anchor every (minutes)|Ancla cada (minutos)
Sweep every (minutes)|Barrido cada (minutos)
Max. transactions per minute|Máx. de transacciones por minuto
Players per sweep|Jugadores por barrido
Save settings|Guardar ajustes
One player|Un jugador
Account (playerName)|Cuenta (playerName)
Compare database and chain|Comparar base de datos y cadena
Write to the chain now|Escribir en la cadena ahora
Restore from the chain|Restaurar desde la cadena
“Restore” never overwrites newer data: counters and experience keep the highest value, states keep the database value, and relations are only restored if the database has none.|“Restaurar” nunca pisa datos más nuevos: los contadores y la experiencia se quedan con el mayor, los estados con el de la base de datos, y las relaciones solo se reponen si la base de datos no tiene ninguna.
Encrypted anchor|Ancla cifrada
Private messages, the Google sign-in wallet records and each account profile, compressed and encrypted (AES-256-GCM) inside the data of one transaction per batch. The contract ignores those extra bytes; the chain keeps them forever.|Los privados, los registros de la cartera del inicio con Google y la ficha de cada cuenta, comprimidos y cifrados (AES-256-GCM) dentro de los datos de una transacción por lote. El contrato ignora esos bytes de más; la cadena los guarda para siempre.
Send a batch now|Enviar un lote ahora
Disaster recovery|Recuperación tras un desastre
After a database wipe: reads every invoice of the contract (200 per call) and every anchored batch, and rebuilds the accounts. It only fills what is missing. It can take several minutes and uses RPC quota.|Tras un borrado de la base de datos: lee cada factura del contrato (200 por llamada) y cada lote anclado, y reconstruye las cuentas. Solo rellena lo que falta. Puede tardar varios minutos y gasta cupo del RPC.
Type RESTAURAR to confirm|Escribe RESTAURAR para confirmar
Restore everything from the chain|Restaurar todo desde la cadena
Select and copy the text|Selecciona y copia el texto
Tutorial|Tutorial
Skills (experience)|Habilidades (experiencia)
Missions completed|Misiones cumplidas
Ranking|Ranking
Friends|Amigos
Lands buildings|Construcciones de las Lands
Encrypted anchor (head)|Ancla cifrada (cabeza)
Backup|Respaldo
Contract connected|Contrato conectado
No contract or relayer|Sin contrato o sin relayer
Anchor key|Clave del ancla
Key ready|Lista
On the chain|En la cadena
Missing|Falta
Set GF_RESPALDO_CLAVE to make it independent of the relayer key|Pon GF_RESPALDO_CLAVE para que no dependa de la clave del relayer
Without a key the anchor stays off|Sin clave, el ancla no funciona
Queue|Cola
Working now|Trabajando ahora
Idle|En espera
Players backed up|Jugadores respaldados
waiting their interval|esperando su intervalo
with errors|con errores
Transactions (this run)|Transacciones (desde el arranque)
Gas spent (this run)|Gas gastado (desde el arranque)
In the network coin (zkLTC on LitVM)|En la moneda de la red (zkLTC en LitVM)
Restored values|Valores restaurados
Taken from the chain because the database had less|Tomados de la cadena porque la base de datos tenía menos
Last sweep|Último barrido
sweeps|barridos
The encrypted anchor has no key.|El ancla cifrada no tiene clave.
Add GF_RESPALDO_CLAVE (any long secret, at least 32 characters) to the backend variables and keep a copy outside the server: without it the anchored batches cannot be read after a wipe.|Añade GF_RESPALDO_CLAVE (un secreto largo, de 32 caracteres o más) a las variables del backend y guarda una copia fuera del servidor: sin ella, tras un borrado no se pueden leer los lotes anclados.
The encrypted anchor is paused.|El ancla cifrada está en pausa.
Private messages, Google wallets and profiles are not being backed up.|Los privados, las carteras de Google y las fichas no se están respaldando.
Unknown (node did not answer)|Desconocido (el nodo no contestó)
Not yet (created on first use)|Aún no (se crea al usarla)
Batches anchored|Lotes anclados
Bytes anchored|Bytes anclados
Compressed and encrypted|Comprimidos y cifrados
Last batch|Último lote
Reading the encrypted batches|Leyendo los lotes cifrados
Reading every invoice of the contract|Leyendo cada factura del contrato
Rebuilding the accounts|Reconstruyendo las cuentas
Finished|Terminado
invoices|facturas
Accounts rebuilt|Cuentas reconstruidas
values restored|valores restaurados
from the anchor|del ancla
profiles|fichas
messages|mensajes
Google wallets|carteras de Google
Recovery finished.|Recuperación terminada.
Recovery stopped with an error.|La recuperación se detuvo con un error.
No player with that account (or without a wallet address).|No hay ningún jugador con esa cuenta (o no tiene dirección de cartera).
Could not read this player.|No se pudo leer este jugador.
Database|Base de datos
(none)|(ninguno)
Not on the chain yet|Aún no está en la cadena
Last write|Última escritura
next allowed write|próxima escritura permitida
last error|último error
Write the account name (playerName).|Escribe el nombre de la cuenta (playerName).
Write this player's changes to the chain now? It skips the waiting intervals and can send several transactions.|¿Escribir ya en la cadena los cambios de este jugador? Se salta los intervalos de espera y puede mandar varias transacciones.
Written|Escrito
Nothing to write: the chain already matches.|Nada que escribir: la cadena ya coincide.
Not completed|No se completó
see the last error|mira el último error
Restore this player from the chain? Only what the database is missing is filled in.|¿Restaurar este jugador desde la cadena? Solo se rellena lo que le falta a la base de datos.
Restored|Restaurado
Nothing to restore: the database already had it.|Nada que restaurar: la base de datos ya lo tenía.
There is no anchor key (GF_RESPALDO_CLAVE).|No hay clave del ancla (GF_RESPALDO_CLAVE).
Not sent|No se envió
Batch sent|Lote enviado
Nothing new to anchor.|Nada nuevo que anclar.
Settings saved.|Ajustes guardados.
Type RESTAURAR to confirm.|Escribe RESTAURAR para confirmarlo.
Rebuild every account from the chain? Only missing data is filled in. It can take several minutes.|¿Reconstruir todas las cuentas desde la cadena? Solo se rellena lo que falta. Puede tardar varios minutos.
Recovery started.|Recuperación iniciada.
Resources & capacity|Recursos y capacidad
Accounts & identity|Cuentas e identidad
Read global table capacity, simulate gradual respawn and price adjustments, and preserve the owner’s limits.|Consulta la capacidad global de las tablas, simula reapariciones y precios graduales y conserva los límites del propietario.
Private administrator directory: wallets, character names, available verified emails, login methods and recorded activity.|Directorio privado del administrador: carteras, nombres, correos verificados disponibles, métodos de acceso y actividad registrada.
Game connections · this instance|Conexiones del juego · esta instancia
Presence unavailable|Presencia no disponible
One verified wallet. All administration tools.|Una cartera verificada. Todas las herramientas administrativas.
All administration tools are available below.|Todas las herramientas administrativas están disponibles debajo.
Copiar error|Copiar error

Control center|Centro de control
Game administration|Administración del juego
Overview|Vista general
Workspace|Espacio de trabajo
Game controls|Controles del juego
Operations|Operaciones
Missions|Misiones
Players & economy|Jugadores y economía
Collections|Colecciones
World & weather|Mundo y clima
Player reports|Reportes de jugadores
Contract analytics|Estadísticas del contrato
Network & RPC|Red y RPC
Change network & RPC|Cambiar la red y el RPC
Change the RPC, explorer and contracts used by the server, the game, the shop, the login and the wallets; test them first, and migrate from testnet to mainnet.|Cambia el RPC, el explorador y los contratos que usan el servidor, el juego, la tienda, el login y las carteras; pruébalos antes, y migra de testnet a mainnet.
Access & permissions|Acceso y permisos
Error monitoring|Monitor de errores
Game operations, in one place.|Todo el juego, bajo control.
Your forest. Your control room.|Tu bosque. Tu centro de control.
Manage the world, its players and its missions from a single workspace.|Gestiona el mundo, sus jugadores y sus misiones desde un solo espacio de trabajo.
Connect your administrator wallet to continue.|Conecta tu cartera administradora para continuar.
The backend verifies your administrator role. A sign-in message proves wallet ownership; it does not send a transaction.|El backend verifica tu rol de administrador. El mensaje de acceso acredita tu cartera; no envía una transacción.
Connect administrator wallet|Conectar cartera administradora
Connect admin wallet|Conectar cartera de administrador
Connect wallet|Conectar cartera
Disconnect|Desconectar
Sign out|Cerrar sesión
Language|Idioma
Appearance|Apariencia
Dark|Oscuro
Light|Claro
Open tool|Abrir herramienta
Open original page|Abrir página original
All tools|Todas las herramientas
Refresh|Actualizar
Refresh data|Actualizar datos
Last updated|Última actualización
Checking your session…|Comprobando tu sesión…
Connecting wallet…|Conectando cartera…
Requesting nonce…|Pidiendo nonce…
Sign the message in your wallet…|Firma el mensaje en tu cartera…
Verifying administrator access…|Verificando acceso de administrador…
No wallet detected. Install MetaMask to continue.|No se detectó una cartera. Instala MetaMask para continuar.
No account selected.|No elegiste ninguna cuenta.
The wallet account changed. Connect again.|La cuenta de la cartera cambió. Conecta de nuevo.
The session and wallet do not match.|La sesión y la cartera no coinciden.
Your session expired. Connect again.|La sesión caducó. Conecta de nuevo.
Your wallet is not an administrator.|Tu cartera no es administradora.
The API could not verify your role. Retry verification without signing again.|La API no pudo verificar tu rol. Reintenta la verificación sin volver a firmar.
Retry verification|Reintentar verificación
Connection unavailable. Check that your backend is running.|Conexión no disponible. Comprueba que tu backend esté activo.
Signature rejected.|Firma rechazada.
Verified administrator|Administrador verificado
Live backend data|Datos reales del backend
Manual refresh|Actualización manual
No data loaded|Sin datos cargados
Unavailable|No disponible
Total accounts|Cuentas totales
Active in 24 hours|Activos en 24 horas
Online now|Conectados ahora
New in 7 days|Nuevos en 7 días
Account activity|Actividad de las cuentas
Daily missions|Misiones diarias
Mission studio|Estudio de misiones
Design, preview and manage daily adventures.|Diseña, previsualiza y administra las aventuras diarias.
Manual editor|Editor manual
Automatic rules|Reglas automáticas
Deliveries & rewards|Entregas y recompensas
History|Historial
Schedule & copy|Calendario y copias
Save in game|Guardar en el juego
Save rules|Guardar reglas
Unsaved changes|Cambios pendientes
Changes saved|Cambios guardados
Draft only|Solo borrador
Leave this tool and discard unsaved changes?|¿Salir de esta herramienta y descartar los cambios pendientes?
Discard unsaved changes?|¿Descartar los cambios pendientes?
Changes are saved only when you choose Save.|Los cambios se guardan solo al pulsar Guardar.
Draft export|Exportar borrador
Import draft|Importar borrador
Duplicate|Duplicar
Move up|Subir
Move down|Bajar
Player preview|Vista previa del jugador
Reward budget per player|Presupuesto de premios por jugador
Mission mix|Tipos de misión
Deliver items|Entregar objetos
Hunt monsters|Cazar monstruos
Total EXP|EXP total
Gold|Oro
Silver|Plata
Reward items|Objetos de recompensa
No missions in the editor.|No hay misiones en el editor.
Add a mission to see its preview.|Añade una misión para ver su vista previa.
No deliveries loaded. Choose Load to read this day.|Sin entregas cargadas. Pulsa Cargar para consultar este día.
Completion by mission|Completadas por misión
Loaded players|Jugadores cargados
Completed missions|Misiones completadas
Issued EXP|EXP entregada
Issued gold / silver|Oro / plata entregados
Values describe the loaded results and current filters.|Los valores describen los resultados cargados y los filtros actuales.
Manual missions take priority over automatic generation.|Las misiones manuales tienen prioridad sobre la generación automática.
Choose an NPC and a UTC day, then load its missions.|Elige un NPC y un día UTC; después carga sus misiones.
Add mission|Añadir misión
Load day|Cargar ese día
UTC day|Día (UTC)
Reset hour (UTC)|Hora de reinicio (UTC)
Reset hour (UTC, 0-23)|Hora de reinicio (UTC, 0-23)
Copy from day|Copiar desde el día
Paste starting on|Pegar a partir del día
Consecutive days|Cuántos días seguidos
Copy|Copiar
Delete displayed day|Borrar el día mostrado
Administrator access|Acceso de administrador
NPC and day|NPC y día
Missions for the day|Misiones del día
Repeat or delete|Repetir o borrar
Mission history|Historial de misiones
Automatic missions|Misiones automáticas
Automatic missions ON|Misiones automáticas activadas
Missions per day (1-10)|Misiones al día (1-10)
Missions per day (always 10)|Misiones al día (siempre 10)
Every NPC hands out 10 automatic missions a day. A day that was saved with fewer is topped up when players open the panel.|Cada NPC da 10 misiones automáticas al día. Un día que se guardó con menos se completa cuando los jugadores abren el panel.
Weight: deliver items|Peso: entregar objetos
Weight: hunt monsters|Peso: cazar monstruos
Chance of an item reward (%)|Probabilidad de premio en objetos (%)
Gold min|Oro mín.
Gold max|Oro máx.
Silver min|Plata mín.
Silver max|Plata máx.
Preview the chosen day|Previsualizar el día elegido
Send preview to the manual editor|Enviar vista previa al editor manual
New roll for TODAY|Nueva tirada para HOY
Who completed what|Quién completó cada misión
Search (player, username or wallet)|Buscar (jugador, usuario o cartera)
Search (name, username or address)|Buscar (nombre, usuario o dirección)
How many to show|Cuántos mostrar
Load history|Cargar historial
Delete ALL history|Borrar TODO el historial
leave empty to see everyone|deja vacío para ver todos
Load|Cargar
Export CSV|Exportar CSV
Item to deliver|Ítem que debe entregar
Internal ID|ID interno
Mission type|Tipo de misión
Monster to defeat|Monstruo que derrotar
Amount|Cantidad
Reward item (optional)|Ítem de recompensa (opcional)
Reward amount|Cantidad de recompensa
Gold reward (0 = none)|Oro de recompensa (0 = nada)
Silver reward (0 = none)|Plata de recompensa (0 = nada)
Title|Título
Requested item display name|Nombre visible del ítem pedido
Reward display name|Nombre visible de la recompensa
Description|Descripción
Texts by language (expand to edit)|Textos por idioma (despliega para editar)
Mission|Misión
Remove|Quitar
Optional|Opcional
optional, e.g. mineral_piedra|opcional, ej. mineral_piedra
English (required)|Inglés (obligatorio)
Spanish|Español
Filipino English|Inglés filipino
Portuguese|Portugués
Chinese|Chino
Korean|Coreano
Item to deliver|Ítem que debe entregar
Name shown to players|Nombre que ven los jugadores
Monster / enemy|Monstruo / enemigo
Reward item|Ítem de recompensa
Weight|Peso
Add|Añadir
Items that can be requested (deliver missions)|Objetos disponibles (misiones de entrega)
Monsters / enemies that can be requested (hunt missions)|Monstruos y enemigos disponibles (misiones de caza)
Reward items (one is picked at random by weight)|Objetos de premio (se elige uno al azar según su peso)
Received|Recibido
Last hand-in|Última entrega
Lifetime total|Acumulado
Records|Registros
Days|Días
Player|Jugador
Players|Jugadores
Username|Usuario
Wallet|Cartera
Address|Dirección
Level|Nivel
Search|Buscar
Clear|Limpiar
Close|Cerrar
Discard|Descartar
Save changes|Guardar cambios
Save|Guardar
Cancel|Cancelar
Confirm|Confirmar
Status|Estado
All|Todos
All|Todas
Active|Activo
Active|activa
Pending|Pendiente
Pending|Pendientes
Warned|Advertido
Warned|Advertidos
Banned|Baneado
Banned|Baneados
Dismissed|Descartado
Dismissed|Descartados
Loading…|Cargando…
Waiting for data…|Esperando datos…
Waiting for authentication…|Esperando autenticación…
Summary|Resumen
Theme|Tema
Not connected|Sin conectar
Not connected|sin conectar
Back|Volver
Previous|Anterior
Next|Siguiente
Try again|Reintentar
Update|Actualizar
Ranger registry|Registro de guardabosques
Rangers only|Solo guardabosques
Connect the administrator wallet to open the player registry. You will sign a message; it does not authorize a transaction.|Conecta la cartera de administrador para abrir el registro de jugadores. Se te pedirá firmar un mensaje; no autoriza ninguna transacción.
Game impact · LitVM|Impacto del juego · LitVM
Backend players and verifiable activity on the single contract.|Jugadores del backend y actividad verificable del contrato único.
Refresh metrics|Actualizar métricas
Verifiable metrics|Métricas verificables
Single contract|Contrato único
Relayer wallet|Wallet Relayer
Available gas (zkLTC)|Gas disponible (zkLTC)
Mined / pending nonce|Nonce minado / pendiente
Relayer signatures · observed ledger|Firmas del Relayer · ledger observado
Sponsored tx · current wallet|Tx patrocinadas · wallet actual
Relayer status · network|Estado Relayer · red
The nonce covers all wallet activity; contract volume counts unique hashes.|El nonce corresponde a toda la actividad de la wallet; el volumen del contrato se cuenta por hashes únicos.
Metric coverage and methodology|Cobertura y metodología de las métricas
Waiting for backend data.|Esperando datos del backend.
Historical contract recovery|Recuperación histórica del contrato
The backend retains progress so analysis can continue after this page closes.|El backend conserva el progreso para continuar el análisis al cerrar esta página.
Waiting for status…|Esperando estado…
Export user audit (CSV)|Exportar Auditoría de Usuarios (CSV)
Export on-chain summary (JSON)|Exportar Resumen On-Chain (JSON)
Generate impact report (LitVM Grant & Airdrop)|Generar Reporte de Impacto (LitVM Grant & Airdrop)
Exports include all authorized records, even when the table has filters or multiple pages. They exclude passwords and private keys.|Las exportaciones incluyen todos los registros autorizados, aunque la tabla tenga filtros o varias páginas. No incluyen contraseñas ni claves privadas.
Audit · Relayer → real player|Auditoría · Relayer → jugador real
Search player by ID, name or wallet|Buscar jugador por ID, nombre o billetera
Sort by|Ordenar por
Most transactions|Más transacciones
Most time played|Más tiempo jugado
ID / Player / Wallet|ID / Jugador / Billetera
Registration / last connection|Registro / última conexión
Total time|Tiempo total
Actor / associated tx|Tx del actor / asociadas
Actor actions|Acciones del actor
Tx / hour · activity|Tx / hora · actividad
Last tx hash|Último Tx Hash
Report language|Idioma del informe
Discord · current members|Discord · miembros actuales
Administrator-supplied data.|Dato aportado por el administrador.
X / Twitter · current followers|X / Twitter · seguidores actuales
Growth · sources and context|Crecimiento · fuentes y contexto
Editable report ready to copy|Informe editable listo para copiar
Regenerate with current data|Regenerar con datos actuales
Copy report|Copiar reporte
Print / Save PDF|Imprimir / Guardar PDF
Contract tables|Tablas del contrato
Table|Tabla
Purpose|Para qué
Total limit|Límite total
Per invoice|Por factura
In use|En uso
Invoices|Facturas
Notices|Avisos
Check again|Volver a mirar
Account age|Antigüedad
Time played|Tiempo jugado
Last seen|Última vez
Game NFT collection|Colección NFT del juego
Collection name|Nombre de la colección
The name players see in My NFTs (the same one shown in MetaMask).|El que verán los jugadores en el panel My NFTs (el mismo que sale en MetaMask).
Collection contract (ERC-721)|Contrato de la colección (ERC-721)
In MetaMask: NFT → details → Contract address.|En MetaMask: el NFT → detalles → “Contract address”.
Network (chain id)|Red (chain id)
Empty = game network.|Vacío = la red del juego.
Network RPC (only if different from the game)|RPC de esa red (solo si no es la del juego)
Save collection|Guardar colección
Reload|Recargar
Remove collection|Quitar la colección
Farming|Siembra
Global success chance (%)|Probabilidad de éxito global (%)
At 20%, 8 out of 10 crops fail when ripening.|Con 20 %, 8 de cada 10 cultivos se echan a perder al madurar.
Growth time multiplier|Multiplicador del tiempo de crecimiento
1 = normal · 2 = twice as long · 0.5 = half as long.|1 = normal · 2 = tarda el doble · 0.5 = la mitad.
Water cost multiplier|Multiplicador del coste de agua
Food cost multiplier|Multiplicador del coste de comida
Crops can die|Los cultivos pueden morir
When disabled, every crop ripens successfully.|Si se desactiva, todo madura bien pase lo que pase.
Difficulty by seed|Dificultad por semilla
Empty = global chance|Vacío = usa la probabilidad global
Save farming|Guardar siembra
Most time played|Los que más han jugado
How many players?|¿Cuántos quieres ver?
From 1 to 500, ordered by time played.|De 1 a 500, ordenados de más tiempo a menos.
View ranking|Ver clasificación
Logins|Entradas
Enter a number and choose View ranking.|Pon un número y pulsa «Ver clasificación».
Player activity (bot check)|Actividad de jugadores (revisión de bots)
Last played|Última partida
First played|Primera partida
Fishing time|Tiempo de pesca
Mining time|Tiempo de minería
Shop time|Tiempo en tienda
Wild lands time|Tiempo en tierras salvajes
Fish caught|Peces capturados
Monsters defeated|Monstruos derrotados
Shop time = inside the shop + with the shop panel open. Flags are hints, not proof.|Tiempo en tienda = dentro de la tienda + con su panel abierto. Las señales son indicios, no pruebas.
Page 1|Página 1
Fishing|Pesca
Mining|Minería
Shop|Tienda
Wild lands|Tierras salvajes
Invited by|Invitado por
Invites|Invitaciones
Flags|Señales
Press «Load».|Pulsa «Cargar».
Leaderboard|Tabla de clasificación
Leaderboard enabled|Tabla activa
When disabled, the game shows a notice instead of the ranking.|Desactivada, el juego muestra un aviso en vez del ranking.
Players in ranking|Jugadores en la tabla
Minimum battles to appear|Batallas mínimas para aparecer
Season name (optional)|Nombre de la temporada (opcional)
Hide banned accounts|Ocultar cuentas baneadas
Hide suspended accounts|Ocultar cuentas suspendidas
Hide training bots|Ocultar bots de entrenamiento
Save leaderboard|Guardar clasificación
Collection studio|Estudio de colecciones
THE FOREST ARCHIVE|EL ARCHIVO DEL BOSQUE
COLLECTION STUDIO / ADMIN|ESTUDIO DE COLECCIONES / ADMIN
Your universe.|Tu universo.
Every piece, under control.|Cada pieza, bajo control.
Create collections, prepare your images and manage every delivery from one workspace.|Crea colecciones, prepara tus imágenes y administra cada envío desde una sola mesa de trabajo.
Access restricted to the owner and contract administrators.|Acceso exclusivo a owner y administradores del contrato.
Sign in with your wallet. Your private key is never needed.|Firma el acceso con tu cartera. No se necesita tu clave privada.
Backend connection|Conexión con el backend
API URL|URL de la API
Save connection|Guardar conexión
Use your trusted server. This panel uses server2.js sessions.|Usa tu servidor de confianza. Este panel utiliza las sesiones de server2.js.
STUDIO / ADMINISTRATION|ESTUDIO / ADMINISTRACIÓN
NFT library|Biblioteca NFT
Multi-account delivery|Sendmulticuentas
Transfers|Movimientos
Linked accounts|Cuentas vinculadas
Contract & permissions|Contrato y permisos
Verified session|Sesión verificada
Administrator|Administrador
Close panel|Cerrar panel
Every piece has a story.|Cada pieza tiene una historia.
The pulse of your collections, in one place.|El pulso de tus colecciones, en un solo lugar.
Create collection|Crear colección
Your collections|Tus colecciones
View all|Ver todas
Movement|Movilización
Confirmed transfers · last 14 days|Transferencias confirmadas · últimos 14 días
ON CHAIN|EN CADENA
Recent activity|Actividad reciente
REAL RECORDS|REGISTRO REAL
Compatible with InvoiceSystem.|Compatible con InvoiceSystem.
Each issued piece links to an invoice of quantity 1. Images, attributes and reversible statuses are stored in the backend.|Cada pieza emitida se vincula a una factura de cantidad 1. Sus imágenes, atributos y estados reversibles se guardan en el backend.
ORGANIZATION|ORGANIZACIÓN
Define their identity, rules and representatives.|Define su identidad, sus reglas y quién las representa.
Active|Activas
Suspended|Suspendidas
Blocked|Bloqueadas
Trash|Papelera
CATALOG|CATÁLOGO
One identity per image. A history for every piece.|Una identidad para cada imagen. Un historial para cada pieza.
Add images|Agregar imágenes
Collection|Colección
Drafts|Borradores
Active|Activos
Suspended|Suspendidos
Blocked|Bloqueados
Order|Orden
Most recent|Más recientes
ID ascending|ID ascendente
Name|Nombre
Select results|Seleccionar resultados
0 selected|0 seleccionados
Prepare deliveries|Preparar envíos
Change status|Cambiar estado
Assign royalties|Asignar royalties
DISTRIBUTION|DISTRIBUCIÓN
Choose exactly which piece each address receives.|Elige exactamente qué pieza recibe cada dirección.
Add destination|Agregar destino
Each row requires a transaction and signature. Draft pieces are issued to their recipient; issued pieces are transferred. If a delivery fails, you can resume pending ones.|Cada fila requiere una transacción y su firma. Las piezas en borrador se emiten al destinatario; las emitidas se transfieren. Si un envío falla, puedes reanudar los pendientes.
Distribution plan|Plan de distribución
0 DELIVERIES|0 ENVÍOS
Piece|Pieza
Destination address|Dirección de destino
Action / result|Acción / resultado
Review and send|Revisar y enviar
Pause after this transaction|Pausar después de esta transacción
Clear completed|Limpiar completados
Import destinations from CSV|Importar destinos desde CSV
One piece per row:|Una pieza por fila:
Load rows|Cargar filas
Download template|Descargar plantilla
TRACEABILITY|TRAZABILIDAD
Who sent, who received and the evidence of every transfer.|Quién envió, quién recibió y la evidencia de cada movimiento.
From|Desde
To|Hasta
Date|Fecha
Piece / event|Pieza / evento
Recipient|Hacia
Transaction|Transacción
OWNERSHIP AND CONNECTIONS|TENENCIA Y CONEXIONES
Addresses connected by transfers, with observed holdings.|Direcciones relacionadas por movimientos, con su tenencia observada.
A connection means a transfer took place between addresses. It does not prove they belong to one person. Holdings reflect the last synchronization.|Una conexión indica que hubo una transferencia entre direcciones. No demuestra que pertenezcan a la misma persona. La tenencia se basa en la última sincronización.
Active pieces|Piezas activas
Received|Recibidos
Sent|Enviados
Related accounts|Cuentas relacionadas
Connected addresses|Direcciones conectadas
RULES AND PAYMENTS|CONFIGURACIÓN Y COBROS
One rule per collection, with per-piece exceptions.|Una regla por colección, con excepciones por pieza.
Assign percentages|Asignar porcentajes
Record payment|Registrar cobro
This contract does not collect royalties. Percentages are backend policies. The chart counts only verified recorded payments; a transfer is not counted as a sale or commission.|Este contrato no cobra royalties. Los porcentajes son políticas guardadas en el backend. El gráfico solo cuenta pagos verificados registrados; una transferencia no se contabiliza como venta ni comisión.
Collected commissions|Comisiones cobradas
VERIFIED PAYMENTS|PAGOS VERIFICADOS
Recorded payments|Cobros registrados
Direct payments in native currency. The administrator declares the sale price; the amount received is verified on chain.|Pagos directos en moneda nativa. El precio de venta es declarado por el administrador; el importe recibido se verifica en cadena.
Payer|Pagador
Receiver|Receptor
Native amount|Importe nativo
Collection rules|Reglas de las colecciones
Reference calculator|Calculadora de referencia
Informational estimate. Does not record a payment.|Estimación informativa. No registra un cobro.
Sale price|Precio de venta
In the same currency as the entered price.|En la misma moneda del precio introducido.
RECOVERY|RECUPERACIÓN
Recover a confirmation after closing your browser or losing connection.|Recupera una confirmación si cerraste el navegador o se interrumpió la conexión.
If you already signed and have a hash, confirm that transaction before attempting another delivery of the same piece.|Si ya firmaste y tienes un hash, confirma esa transacción antes de intentar otro envío de la misma pieza.
SYSTEM|SISTEMA
System authority is verified on chain.|La autoridad del sistema se comprueba en cadena.
Synchronize transfers|Sincronizar movimientos
Query events and owners through the backend. Use short ranges if your RPC provider limits queries.|Consulta eventos y propietarios desde el backend. Usa intervalos cortos si tu proveedor RPC limita las consultas.
Start block (optional)|Bloque inicial (opcional)
End block (optional)|Bloque final (opcional)
Synchronize chain|Sincronizar cadena
Catalog backup|Respaldo del catálogo
Export metadata, attributes, observed owners and history as JSON.|Exporta metadatos, atributos, propietarios observados e historial en JSON.
Export catalog|Exportar catálogo
The export contains loaded records. It does not replace a MongoDB backup; images remain in the backend.|La exportación incluye los registros cargados. No reemplaza un respaldo de MongoDB; las imágenes permanecen en el backend.
Collection owners|Dueños de colección
Compatibility scope|Alcance de la compatibilidad
On chain|En cadena
In the backend|En el backend
Configure collection types, issue individual invoices, transfer, verify ownership and query events.|Configurar el tipo de la colección, emitir facturas individuales, transferir, verificar tenencia y consultar eventos.
About the royalty standard|Sobre el estándar de royalties
Synchronization pending|Sincronización pendiente
COLLECTION|COLECCIÓN
Review operation|Revisar operación
World weather|Clima del mundo
Administration panel|Panel de administración
Right now|Ahora mismo
What players are seeing right now.|Lo que están viendo los jugadores en este momento.
Game time|Hora del juego
Set daytime|Poner de día
Set nighttime|Poner de noche
Clock mode|Modo del reloj
Automatic|Automático
automatic|automático
Manual|Manual
manual|manual
Set time (manual)|Fijar la hora (manual)
From 00:00 to 23:59. Dawn at 06:00, dusk at 18:00.|De 00:00 a 23:59. Amanece a las 06:00 y anochece a las 18:00.
Set|Fijar
Return to normal time|Volver a la hora normal
Master switch|Interruptor general
When off, all weather stops, including wind and rain. Players see a clear world.|Apagado no hay clima de ninguna clase: ni viento ni lluvia. Los jugadores ven el mundo despejado.
Weather enabled|Clima encendido
Turning it off ends the current weather.|Si lo apagas, se acaba lo que hubiera en curso.
Mode|Modo
Wind|Viento
Leaves drift and trees sway.|Cruzan hojas y los árboles se mecen.
Wind intensity|Fuerza del viento
Rain|Lluvia
Drops, splashes and a darker world.|Gotas, salpicaduras y el mundo más apagado.
Rain intensity|Fuerza de la lluvia
Thunder|Truenos
Lightning illuminates the screen and shakes the camera. Only visible during rain.|Rayos y centellas que iluminan la pantalla y sacuden la cámara. Solo se ven si está lloviendo.
Snow|Nieve
Snowflakes drift down and settle on the ground.|Copos que caen despacio y se posan en el suelo.
Snow intensity|Fuerza de la nieve
Sunny|Soleado
Sun intensity|Fuerza del sol
Cloudy|Nublado
Cloud coverage|Cuánto tapan
0.2 means a few subtle high clouds; 2 means an overcast sky with strong shadows.|0.2 son cuatro nubes altas que apenas se notan; 2 es un cielo cubierto con sombras marcadas.
Season|Estación del año
Spring|Primavera
Summer|Verano
Autumn|Otoño
Winter|Invierno
Server draw frequency and probabilities.|Con qué frecuencia y con qué probabilidad sortea el servidor.
Wind probability|Probabilidad de viento
On each draw.|En cada sorteo.
Rain probability|Probabilidad de lluvia
On each draw. Rain usually comes with wind.|En cada sorteo. Si llueve, casi siempre viene con viento.
Snow probability|Probabilidad de nieve
Draw interval|Cada cuánto se sortea
Minutes, from 1 to 1440 (one day).|Minutos, de 1 a 1440 (un día).
Duration|Duración
Minutes: minimum and maximum weather duration. Up to 1440, a full day.|Minutos: de cuánto a cuánto dura una racha. Hasta 1440, que es un día entero.
to|a
Launch & schedule|Lanzar y programar
What|Qué
Storm|Tormenta
Clear sky|Despejar
For|Durante
Minutes.|Minutos.
Launch now|Lanzar ahora
Add to queue|Añadir a la cola
Weather queue|Cola de climas
Skip to next|Saltar al siguiente
Clear queue|Vaciar la cola
Save configuration|Guardar configuración
Discard changes|Descartar cambios
Reports console|Consola de reportes
Connect the administrator wallet to view player reports, review account information and apply sanctions.|Conecta la cartera de administrador para ver los reportes de jugadores, revisar la información de cada cuenta y aplicar sanciones.
Active suspensions|Suspensiones activas
Case file|Expediente
Choose a report to view its full case file.|Elige un reporte de la lista para ver el expediente completo.
Bot / automation|Bot / automatización
Cheating / exploits|Trampas / exploits
Harassment or abuse|Acoso o abuso
Scam or fraud|Estafa o fraude
Spam / chat flooding|Spam / inundar el chat
Inappropriate name|Nombre inapropiado
Game bug abuse|Abuso de un fallo del juego
Other|Otro
Why the player was reported|Por qué fue reportado
Reported by|Reportado por
Report date|Fecha del reporte
Where|Dónde
Handled by|Atendido por
Handled on|Atendido el
Player information|Información del jugador
Account|Cuenta
Online now|Conectado ahora
Pet|Mascota
Account created|Cuenta creada
Sessions|Sesiones
Gold / Silver|Oro / Plata
Skills|Habilidades
Received verifications|Verificadores recibidos
Actions|Acciones
Internal note (administrators only)|Nota interna (solo la ven los administradores)
Suspension days|Días de suspensión
Send warning|Enviar advertencia
Suspend temporarily|Suspender temporalmente
Already banned|Ya está baneado
Ban account|Banear cuenta
Remove ban|Quitar el baneo
Dismiss (no sanction)|Quitar de la lista (sin sanción)
Delete report permanently|Borrar el reporte para siempre
Lift|Levantar
Contract ledger|Libro del contrato
No network|Sin red
Contract statistics|Estadísticas del contrato
Contract address (InvoiceSystem)|Dirección del contrato (InvoiceSystem)
Connect MetaMask|Conectar MetaMask
Accounts with authority|Cuentas con poder
Find admins in history|Buscar admins en el historial
Role|Papel
Balance (zkLTC)|Saldo (zkLTC)
Queued|En cola
Tables (types)|Tablas (tipos)
Configured|Configuradas
Near limit|Cerca del límite
In circulation|En circulación
Limit|Límite
Usage|Uso
Burned|Quemado
Activity|Actividad
7 days|7 días
Read activity|Leer actividad
All contract events in the selected window. Times are approximate (interpolated between blocks).|Todos los eventos del contrato en la ventana elegida. Las horas son aproximadas (se interpolan entre bloques).
Most active accounts|Cuentas más activas
Events|Eventos
Tables with most new invoices|Tablas con más facturas nuevas
Created|Creadas
Units|Unidades
Who pays for gas|Quién paga el gas
Tx (sample)|Tx (muestra)
Average gas|Gas medio
Cost|Coste
Block|Bloque
Event|Evento
Detail|Detalle
Invoice by ID|Factura por id
View|Ver
Invoice by manualId|Factura por manualId
Wallet inventory|Inventario de una cartera
Access Gate — Admin Panel|Puerta de acceso — Administración
Grassland Forest · control who can enter the game (whitelist / bans). Admin wallet only.|Grassland Forest · controla quién puede entrar al juego (lista de acceso / bloqueos). Solo cartera administradora.
Admin sign-in|Acceso de administrador
Not connected.|Sin conectar.
Connect & sign in|Conectar e iniciar sesión
Access mode|Modo de acceso
Everyone (except banned)|Todos (salvo bloqueados)
Whitelist only|Solo lista de acceso
In|En
, only the addresses below can enter. Bans always apply in both modes.|, solo pueden entrar las direcciones de abajo. Los bloqueos se aplican en ambos modos.
Whitelist|Lista de acceso
Wallet address (0x…)|Dirección de cartera (0x…)
Bans|Bloqueos
Reason|Motivo
Add ban|Añadir bloqueo
Changes are only saved when you press|Los cambios solo se guardan al pulsar
Error Reporter|Monitor de errores
Admin access only. Connect the wallet registered as an administrator.|Acceso exclusivo de administrador. Conecta la cartera registrada como administradora.
Client errors|Errores del cliente
Relay failures|Fallos del relayer
Unique errors|Errores únicos
Total occurrences|Ocurrencias totales
Error types|Tipos de error
Showing|Mostrando
All types|Todos los tipos
Delete all|Borrar todo
Type|Tipo
Message|Mensaje
Scene|Escena
Count|Cantidad
Last seen|Última detección
No client errors recorded. That is good news.|Sin errores del cliente registrados.
Previous|Anterior
Abnormal failures|Fallos anómalos
Contract reverts are excluded on purpose: a revert is the chain saying|Las reversiones del contrato se excluyen: una reversión es la cadena diciendo
for a legitimate reason (no balance, no permission, a failed requirement). What is listed here is the abnormal kind — node down, nonce clashes, timeouts, gas problems — the ones worth investigating.|por un motivo legítimo (saldo insuficiente, falta de permiso o requisito incumplido). Aquí se muestran fallos anómalos: nodo caído, conflictos de nonce, tiempos agotados o problemas de gas.
Contract · Function|Contrato · Función
Error|Error
Retries|Reintentos
When|Cuándo
No abnormal relay failures. The chain link is healthy.|No hay fallos anómalos del relayer. La conexión con la cadena funciona.
Stack trace|Traza del error
Delete|Borrar
No addresses whitelisted.|La lista de acceso está vacía.
No bans.|No hay bloqueos.
Unban|Desbloquear
No reason|Sin motivo
Saved.|Guardado.
Signed out.|Sesión cerrada.
Enter a valid 0x address.|Introduce una dirección 0x válida.
Not signed in as an administrator yet.|Aún no has iniciado sesión como administrador.
No players match.|Ningún jugador coincide.
Load the table first.|Carga primero la tabla.
Load the deliveries first.|Carga primero las entregas.
That day has no missions for this NPC.|Ese día no tiene misiones para este NPC.
Nobody has handed in or hunted anything that day yet.|Nadie ha entregado misiones ni cazado ese día todavía.
Make a preview first (👁).|Genera primero una vista previa (👁).
Nothing comes out: add items or monsters and give their type some weight.|No se genera nada: añade objetos o monstruos y asigna peso a su tipo.
First connect the administrator wallet.|Primero conecta la cartera de administrador.
Choose a day.|Elige un día.
No matching players.|No hay jugadores que coincidan.
No days loaded for this NPC yet.|Todavía no hay días cargados para este NPC.
Access granted.|Acceso correcto.
Cancelled.|Cancelado.
Day deleted.|Día borrado.
Pending session|Sesión pendiente
Manage players, farming, economy and rankings.|Gestiona jugadores, siembra, economía y clasificaciones.
Create collections and manage NFT distribution.|Crea colecciones y administra la distribución NFT.
Control weather, seasons and the world clock.|Controla el clima, las estaciones y el reloj del mundo.
Review player reports and moderation cases.|Revisa denuncias de jugadores y expedientes de moderación.
Read invoices, contract activity and gas usage.|Consulta facturas, actividad del contrato y uso de gas.
Manage the whitelist and game entry rules.|Administra la lista de acceso y las reglas de entrada al juego.
Investigate client errors and relay failures.|Investiga errores del cliente y fallos del relayer.
Build daily quests and balance their rewards.|Crea misiones diarias y equilibra sus recompensas.
One connected wallet. Ten tools.|Una cartera conectada. Diez herramientas.
Check your API connection|Comprueba tu conexión con la API
Your tools are ready.|Tus herramientas están listas.
Select a tool from the navigation to begin.|Selecciona una herramienta del menú para empezar.
Open missions|Abrir misiones
Data is read from your existing server. Refresh when you need an updated snapshot.|Los datos se consultan en tu servidor existente. Actualiza cuando necesites una nueva lectura.
New accounts in 24 h|Cuentas nuevas en 24 h
New accounts in 7 d|Cuentas nuevas en 7 días
Active accounts in 24 h|Cuentas activas en 24 h
Counts can overlap; these are snapshots, not a time series.|Los grupos pueden coincidir; son una lectura actual, no una serie histórica.
Today (UTC)|Hoy (UTC)
Saved days|Días guardados
Scheduled missions|Misiones programadas
Automatic generation|Generación automática
Farmer Joe|Granjero Joe
Guardian|Guardián
Enabled|Activada
Disabled|Desactivada
Search tools…|Buscar herramientas…
No matching tools.|No hay herramientas que coincidan.
Go to overview|Ir al resumen
Open navigation|Abrir navegación
Close navigation|Cerrar navegación
Loading tool…|Cargando herramienta…
Tool did not finish loading. Open its original page or retry.|La herramienta no terminó de cargar. Abre su página original o reintenta.
This tool has a pending transaction. Wait for it to finish.|Esta herramienta tiene una transacción pendiente. Espera a que termine.
The tool is still loading.|La herramienta sigue cargando.
Signed in as|Sesión iniciada como
Choose a mission section|Elige una sección de misiones
More controls|Más controles
All ten tools are available below.|Las diez herramientas están disponibles abajo.
No live data is stored in the browser.|No se guardan datos de sesión en el navegador.
This page works through your existing backend session.|Esta página utiliza la sesión de tu backend existente.
English|Inglés
Spanish|Español
Yes|Sí
No|No
Not saved yet|Aún sin guardar
Editor contents|Contenido del editor
This is a draft preview. Save to publish it in the game.|Esta es una vista previa del borrador. Guarda para publicarlo en el juego.
Import replaces only the local editor after confirmation.|La importación reemplaza solo el editor local tras confirmar.
Download a JSON backup before editing a saved day.|Descarga un respaldo JSON antes de editar un día guardado.
Load the selected day before saving to avoid replacing another day's missions.|Carga el día seleccionado antes de guardar para evitar reemplazar misiones de otro día.
The selection changed. Load this NPC and day before saving.|La selección cambió. Carga este NPC y día antes de guardar.
Preview is out of date. Generate a new preview.|La vista previa quedó desactualizada. Genera una nueva.
At most 10 missions per NPC and day.|Máximo 10 misiones por NPC y día.
Mission IDs must be unique and nonempty.|Los IDs de misión deben ser únicos y no estar vacíos.
Complete the highlighted numeric fields.|Completa los campos numéricos indicados.
Imported draft. Review it before saving.|Borrador importado. Revísalo antes de guardar.
Invalid mission draft file.|El archivo de borrador de misiones no es válido.
The draft file is too large (maximum 1 MB).|El borrador es demasiado grande (máximo 1 MB).
No completed missions in these results.|No hay misiones completadas en estos resultados.
Automatic missions for future days use the saved rules.|Las misiones automáticas de días futuros usan las reglas guardadas.
Load the rules before saving.|Carga las reglas antes de guardar.
Minimum values must not exceed maximum values.|Los mínimos no pueden superar los máximos.
Add items or monsters with a positive mission weight.|Añade objetos o monstruos con un peso de misión positivo.
Save replaces every mission for this NPC and day. Continue?|Guardar reemplaza todas las misiones de este NPC y día. ¿Continuar?
This will replace missions on the destination days. Continue?|Esto reemplazará las misiones de los días de destino. ¿Continuar?
Mission editor contains changes. Replace them with the preview?|El editor tiene cambios. ¿Reemplazarlos por la vista previa?
Replace the local editor with this imported draft?|¿Reemplazar el editor local por este borrador importado?
Mission language|Idioma de la misión
Reward|Recompensa
No item reward|Sin premio en objetos
Copy address|Copiar dirección
Wallet copied.|Cartera copiada.
Could not copy wallet.|No se pudo copiar la cartera.
This tool is currently open.|Esta herramienta está abierta.
Preview does not save or send rewards.|La vista previa no guarda ni envía recompensas.
Delivery completion|Entrega de misiones
Rule distribution|Distribución de reglas
Manual|Manual
Automatic|Automático
Source|Origen
JSON backup|Respaldo JSON
No saved daily missions.|Sin misiones diarias guardadas.
Saved snapshot|Lectura guardada
New mission|Nueva misión
More|Más
Protect your work|Protege tu trabajo
Read-only analytics|Análisis de solo lectura
Game control|Control del juego
Moderation|Moderación
Assets|Activos
System|Sistema
Mission editing|Edición de misiones
Transaction in progress|Transacción en curso
Keep this tool open until its transaction finishes.|Mantén esta herramienta abierta hasta que termine su transacción.
Go back|Volver
Connection|Conexión
Loading the rules…|Cargando las reglas…
Rules loaded.|Reglas cargadas.
Rules saved.|Reglas guardadas.
Preview ready.|Vista previa lista.
Deliveries loaded.|Entregas cargadas.
History loaded.|Historial cargado.
Day loaded.|Día cargado.
Day saved.|Día guardado.
No manual missions for this day. You can create a draft.|Este día no tiene misiones manuales. Puedes crear un borrador.
No rules available.|No hay reglas disponibles.
Requested amount|Cantidad solicitada
Objectives|Objetivos
Rewards|Recompensas
Translations|Traducciones
Data could not be loaded.|No se pudieron cargar los datos.
Session could not be verified.|No se pudo verificar la sesión.
Loading deliveries…|Cargando entregas…
Loading history…|Cargando historial…
Mission configuration|Configuración de misiones
Reward totals apply to one player completing all missions in this draft.|Los totales corresponden a un jugador que complete todas las misiones del borrador.
Preview totals are estimates of the draft, not rewards already paid.|Los totales describen el borrador; no son premios ya pagados.
Actual rewards shown here come from the backend delivery records.|Los premios reales mostrados aquí proceden de los registros de entregas del backend.
Limited result set|Resultados limitados
These results may be limited by the API. Use the search to narrow the query.|La API puede limitar estos resultados. Usa la búsqueda para acotar la consulta.
The loaded results include up to 300 delivery records per source.|Los resultados cargados incluyen hasta 300 registros de entregas por origen.
Manual editor|Editor manual
Automatic rules|Reglas automáticas
Deliveries|Entregas
Schedule|Calendario
Saved manually|Guardado manualmente
Automatically generated|Generado automáticamente
1 · Administrator access|1 · Acceso de administrador
2 · NPC and day|2 · NPC y día
3 · Missions for the day|3 · Misiones del día
4 · Repeat or delete|4 · Repetir o borrar
5 · Mission history|5 · Historial de misiones
This signature only proves wallet ownership and does not authorize a transaction.|La firma solo demuestra que la cartera es tuya y no autoriza ninguna transacción.
Saved days for this NPC appear below. Select one to edit it.|Los días ya cargados de este NPC aparecen abajo; púlsalos para editarlos.
Saving replaces all missions for this NPC and day. Players receive the update when they open the mission panel.|Se reemplazan TODAS las misiones de ese NPC y día. El juego las lee al abrir el panel de misiones, así que se reflejan sin tocar nada más.
no manual missions|no hay misiones manuales
When a day has|Cuando un día
deliver|entregar
hunt|cazar
, the game builds that NPC's missions from these rules: how many per day, the mix of|, el juego genera las misiones del NPC según estas reglas: cantidad diaria, combinación de
missions, which items or monsters can be asked for, and which rewards can come out (random, by weight). Manual missions for a day always win. Uses the NPC chosen in section 2.|misiones, objetos o monstruos solicitados y premios posibles (al azar, según su peso). Las misiones manuales tienen prioridad. Se aplica al NPC elegido arriba.
Gold is real money (1 gold = 1 USD): the server caps it at 1000 per mission. Only items that can be minted on-chain are accepted as rewards.|El servidor trata el oro como moneda de valor real (1 oro = 1 USD) y lo limita a 1000 por misión. Solo acepta objetos acuñables en cadena como premios.
For the NPC and day chosen in section 2: every player who did something that day (handed in a mission or hunted), which missions they completed or not, and what they received — with their wallet, name and level.|Para el NPC y día elegidos: jugadores que entregaron misiones o cazaron, sus misiones completadas o pendientes y los premios recibidos, con cartera, nombre y nivel.
Players ranked by total missions delivered. The|Quién ha entregado más misiones. El
lifetime total|acumulado
is the account's all-time counter; the|es el contador de toda la vida de la cuenta; los
records|registros
are daily deliveries, which are removed when clearing history.|son las entregas guardadas día a día, que son las que se borran al limpiar.
Current rules|Reglas actuales
No automatic missions|Sin misiones automáticas
Rules are disabled for this NPC.|Las reglas están desactivadas para este NPC.
No automatic tasks will be generated until rules are enabled and saved.|No se generarán misiones automáticas hasta activar y guardar las reglas.
View all controls|Ver todos los controles
Open full page|Abrir página completa
Loading|Cargando
Confirm before saving|Confirma antes de guardar
Prepared locally|Preparado localmente
Total missions|Misiones totales
Default rules|Reglas predeterminadas
Automatic missions|Misiones automáticas
No data|Sin datos
Saved days|Días guardados
Manual missions|Misiones manuales
Connected|Conectado
No preview yet|Aún sin vista previa
Date and NPC|Fecha y NPC
Edit missions|Editar misiones
Review rewards|Revisar premios
Publish in game|Publicar en el juego
The original controls remain available in each tool.|Los controles originales siguen disponibles en cada herramienta.
Back to control center|Volver al centro de control
Choose appearance|Elegir apariencia
Choose language|Elegir idioma
Security|Seguridad
Signed wallet session|Sesión de cartera firmada
Ready|Listo
read-only|solo lectura
Administrator only|Solo administrador
Refresh failed. The previous snapshot is still displayed.|No se pudo actualizar. Se mantiene la lectura anterior.
Could not load tool|No se pudo cargar la herramienta
Requests were cancelled because the session changed.|Las solicitudes se cancelaron porque cambió la sesión.
Gold reward|Premio en oro
Silver reward|Premio en plata
Tools|Herramientas
Administration|Administración
Active tool|Herramienta activa
Show all|Mostrar todo
Preparing workspace…|Preparando el espacio de trabajo…
Backend|Backend
Connected tools|Herramientas conectadas
Only the selected tool runs in this workspace.|Solo se ejecuta la herramienta seleccionada en este espacio.
Use this workspace to keep all your game controls organized.|Usa este espacio para mantener organizados los controles del juego.
Activity snapshot|Lectura de actividad
Accounts|Cuentas
UTC|UTC
Today|Hoy
Good to go|Listo para empezar
Close workspace|Cerrar espacio de trabajo
Automatic rules preview|Vista previa de reglas automáticas
Update preview|Actualizar vista previa
Scroll to top|Subir al inicio
Details|Detalles
Item|Objeto
Requested|Solicitado
Quantity|Cantidad
No changes pending|Sin cambios pendientes
Read the selected day|Consultar el día elegido
Save this draft|Guardar este borrador
Navigation|Navegación
Select tool|Seleccionar herramienta
Retry|Reintentar
This account has no administrator permission.|Esta cuenta no tiene permiso de administrador.
Please wait…|Espera…
Gold maximum per player|Oro máximo por jugador
Silver maximum per player|Plata máxima por jugador
Currency rewards|Premios en monedas
Changes are not saved automatically.|Los cambios no se guardan automáticamente.
Every field keeps its original game identifier.|Cada campo conserva su identificador original del juego.
No transaction was sent.|No se envió ninguna transacción.
Exported|Exportado
Mission count|Cantidad de misiones
No data available.|No hay datos disponibles.
Game operations,|Todo el juego,
in one place.|bajo control.
Your forest.|Tu bosque.
Your control room.|Tu centro de control.
Your workspace|Tu espacio de trabajo
Game administration / Missions|Administración del juego / Misiones
Farmer Joe|granjero
Guardian|guardian
Hunt monsters / enemies|Cazar monstruos / enemigos
Remove|Quitar
Ranger registry · Grassland Forest|Registro de guardabosques · Grassland Forest
Reports console · Grassland Forest|Consola de reportes · Grassland Forest
Contract ledger · Grassland Forest|Libro del contrato · Grassland Forest
Player audit with backend-attributed hashes and contract operations.|Auditoría de jugadores con hashes y operaciones del contrato atribuidas por el backend.
“Organic Human Activity” is a behavioral indication, not proof that an account is human. The actor requires an authenticated caller or registered sender; historical inventory associations do not prove who initiated the operation and are shown separately. Each hash is counted once per actor; a transaction may contain several operations. Backend users are not equivalent to unique on-chain wallets.|“Actividad Orgánica Humana” es un indicio de comportamiento, no demuestra que una cuenta sea humana. El actor requiere un caller autenticado o un emisor registrado; las asociaciones históricas al inventario no prueban quién originó la operación y se muestran aparte. Un hash se cuenta una vez por actor; una transacción puede contener varias operaciones. Los usuarios del backend no equivalen a wallets únicas on-chain.
The report retains its snapshot date. Regenerating replaces edited text. To create a PDF, choose Save as PDF in the print dialog.|El informe conserva la fecha de la instantánea. Al regenerarlo se reemplaza el texto editado. Para crear el PDF, elige “Guardar como PDF” en el diálogo de impresión.
. Use the full catalog identifier from the detail view or export. Do not repeat pieces.|. Usa el identificador completo del catálogo, disponible en la ficha o exportación. No repitas piezas.
The system owner can assign or remove a delegate per collection. If already a contract administrator, that delegate and the system owner can manage the collection here. Other administrators have read access. A wallet without the admin role is recorded as a representative and cannot sign in. This assignment does not grant global contract permissions.|El owner del sistema puede asignar o retirar un delegado por colección. Si ese delegado ya es administrador contractual, él y el owner del sistema podrán gestionar esa colección en el panel. Los demás administradores tendrán acceso de lectura. Una cartera sin el rol admin queda registrada como representante y no puede iniciar sesión. Esta asignación no concede poderes contractuales globales.
Names, images, attributes, royalty policies, representatives and reversible blocking, suspension or trash. These policies govern operations in this panel.|Nombres, imágenes, atributos, royalties configurados, representantes y bloqueo, suspensión o papelera reversibles. Estas políticas rigen las operaciones de este panel.
InvoiceSystem does not expose tokenURI or ERC-721/ERC-1155. Backend controls cannot prevent operations another administrator performs directly on the contract.|InvoiceSystem no expone tokenURI ni ERC-721/ERC-1155. Los controles del backend no impiden operaciones que otro administrador ejecute directamente contra el contrato.
Connect the administrator wallet to configure the world's weather. It is the same wallet used for|Conecta la cartera de administrador para configurar el tiempo que hace en el mundo. Es la misma cartera que abre
Day or night for everyone. In|Día o noche para todo el mundo. En
the clock runs by itself: Set daytime / nighttime|el reloj corre solo: «Poner de día / de noche» lo
advances|adelanta
it to 08:00 or 21:00 and it keeps running from there. In|hasta las 08:00 o las 21:00 y desde ahí sigue corriendo. En
the time stays|la hora se queda
still|quieta
where you set it. Players see the change immediately.|donde la pongas. Los jugadores lo ven al momento.
: runs by itself.|: corre solo.
: time remains fixed at the value you enter.|: la hora se queda fija en la que escribas.
: the server draws the weather every few minutes.|: el servidor lo sortea cada tantos minutos.
: applies exactly what you set below and does not change by itself.|: manda exactamente lo que pongas aquí abajo y no cambia solo.
What is visible when the mode is|Lo que se ve cuando el modo es
. In automatic mode, these switches show the current weather, but the draw changes it.|. En automático estos interruptores muestran lo que hay en curso, pero los cambia el sorteo.
Sunbeams enter from the top left, where the game's light comes from. This removes rain and snow: sunshine and rain cannot run together.|Entran rayos de sol por la esquina de arriba a la izquierda, de donde viene la luz del juego. Quita la lluvia y la nieve: no puede hacer sol y llover a la vez.
Nothing falls from the sky: cloud shadows cross the world floor. They follow the map, so players walk through them like real shadows. This removes the sun effect: sunbeams and an overcast sky cannot run together.|No cae nada del cielo: lo que se ve son las SOMBRAS DE LAS NUBES cruzando el suelo del mundo. Van pegadas al mapa, no a la cámara, así que al caminar se atraviesan como una sombra de verdad. Quita el sol: no puede haber rayos y cielo cubierto a la vez.
Changes the color of|Cambia el color de
the whole|todo
world. In|el mundo. En
it follows the actual month. The transition takes a couple of seconds.|sale del mes de verdad. El cambio no es de golpe: cruza en un par de segundos.
Choose|Elige
what|qué
and|y
how long|cuánto
Launch|Lanzar
applies it right now;|lo pone ya mismo;
schedules it after the current weather ends. You choose the minutes: from 1 to 1440.|lo deja apuntado para cuando acabe lo que haya en curso. Los minutos los pones tú: de 1 a 1440.
Weather runs|Se van poniendo
one after another|uno detrás de otro
as each previous entry ends. The queue takes priority over the automatic draw: scheduled weather overrides random selection.|conforme acaba el anterior. La cola manda sobre el sorteo automático: mientras haya algo apuntado, el azar no pinta nada.
Connect the wallet of the|Conecta la cartera del
owner|owner
or a contract|o de un
admin|admin
to the contract. This page only reads the chain: no signing is required.|del contrato. La página solo lee la cadena: no pide firmar nada.
The owner and your wallet are always checked. Other admins are discovered through AdminAdded / AdminRemoved events: use the button to scan history (progress is remembered).|El owner y tu cartera se comprueban siempre. Los demás admins salen de los eventos AdminAdded / AdminRemoved: pulsa el botón para recorrer el historial (se recuerda lo ya leído).
The 52 game tables, plus those found in scanned TipoLimitSet events. Usage = circulating units ÷ limit.|Las 52 tablas que usa el juego, más las que aparezcan en los eventos TipoLimitSet leídos. Uso = en circulación ÷ límite.
No token needs to be pasted: sign a message with the administrator wallet, just as in the player panel. The signature only proves wallet ownership and does not authorize a transaction.|Ya no hace falta pegar ningún token: se entra firmando un mensaje con la cartera de administrador, igual que en el panel de jugadores. La firma no autoriza ninguna transacción, solo demuestra que la cartera es tuya.
World weather — Grassland Forest|Clima — Grassland Forest
Grassland Forest — Daily missions|Grassland Forest — Misiones diarias
Search by wallet address or character name…|Buscar por dirección de cartera o nombre del personaje…
Search by player, wallet, reason or details…|Buscar por jugador, cartera, motivo o detalle…
Search collection…|Buscar colección…
Name, #ID or address…|Nombre, #ID o dirección…
Address, piece or transaction…|Dirección, pieza o transacción…
Filter table…|Filtrar tabla…
Search message, scene or file…|Buscar mensaje, escena o archivo…
No players yet.|Todavía no hay jugadores.
No data|sin datos
Character data|Datos del personaje
Account|Cuenta
Registration|Alta
Logins|Inicios de sesión
Inventory|Inventario
Chest|Cofre
Contract invoices|Facturas del contrato
No fields to save.|No hay nada que guardar.
Loading player…|Cargando ficha…
Reading contract…|Leyendo el contrato…
No wallet|sin cartera
Character level|Nivel personaje
Pet level|Nivel mascota
Character name|Nombre personaje
Pet name|Nombre mascota
Inventory plots|Parcelas (inventario)
Placed plots|Parcelas colocadas
Write to chain now|Escribir en la cadena ahora
Level, Exp and Pet level are also written to the chain: the experience invoice and the level table. Changing one of them is enough.|Nivel, Exp y Nivel mascota también se escriben en la cadena: la factura de experiencia y la tabla de nivel. Basta con cambiar uno de ellos.
Chain reading|Lectura de la cadena
Pause chain reading|Pausar la lectura de la cadena
Resume chain reading|Reanudar la lectura de la cadena
Resume reading|Reanudar la lectura
Running|En marcha
The historical chain scan reads the chain block by block with the same RPC quota as the game. If the game shows “Bandwidth limit exceeded”, pause it.|El escaneo histórico lee la cadena bloque a bloque con el mismo cupo de RPC que el juego. Si el juego muestra «Bandwidth limit exceeded», páusalo.
Uses the same RPC quota as the game. If the game shows «Bandwidth limit exceeded», pause it.|Usa el mismo cupo de RPC que el juego. Si el juego muestra «Bandwidth limit exceeded», páusala.
Chain reading running. It uses the same RPC quota as the game.|Lectura de la cadena en marcha. Gasta el mismo cupo de RPC que el juego.
Chain reading resumed. It uses the same RPC quota as the game.|Lectura de la cadena reanudada. Gasta el mismo cupo de RPC que el juego.
Chain reading paused: the RPC is left for the game.|Lectura de la cadena en pausa: el RPC queda para el juego.
Chain reading resumed.|Lectura de la cadena reanudada.
Chain reading paused.|Lectura de la cadena en pausa.
The server does not have this button yet: upload the new server2.js.|El servidor todavía no tiene este botón: sube el server2.js nuevo.
The game server does not have this control yet: upload the new server2.js.|El servidor del juego todavía no tiene este control: sube el server2.js nuevo.
The state could not be read.|No se pudo leer el estado.
The change could not be saved.|No se pudo guardar el cambio.
Delete account|Eliminar la cuenta
Delete permanently|Eliminar definitivamente
Farming configuration saved|Configuración de siembra guardada
Leaderboard configuration saved|Configuración de clasificación guardada
Default values|Valores por defecto
No tables returned by the server.|El servidor no devolvió ninguna tabla.
No seeds returned by the server.|El servidor no informó de ninguna semilla.
Reading…|Leyendo…
Searching…|Buscando…
Version|Versión
Invoices issued|Facturas emitidas
Active invoices|Facturas activas
Circulating units|Unidades en circulación
Burned units|Unidades quemadas
Configured tables|Tablas configuradas
Migration|Migración
Sealed|Sellada
Open|Abierta
Created|Creada
Increased|Aumentada
Spent|Gastada
Deleted|Borrada
Transferred|Transferida
Moved|Movida
Slot|Casilla
Migrated|Migrada
Configuration|Configuración
No tables match this filter.|Ninguna tabla con ese filtro.
No permission|sin permiso
Low gas balance|poco saldo para gas
Healthy|bien
Nothing in this window.|Nada en esta ventana.
Enter a number.|Escribe un número.
Invoice not found.|No existe esa factura.
No ACTIVE invoice with that manualId.|No hay ninguna factura ACTIVA con ese manualId.
Invalid address.|Dirección no válida.
Owner|Dueño
Active|Activa
Unassigned|sin asignar
free|libre
Delete ALL client error reports? This cannot be undone.|¿Borrar TODOS los reportes de errores del cliente? Esto no se puede deshacer.
Really delete every report? Last chance.|¿Borrar todos los reportes? Última oportunidad.
You rejected the signature.|Rechazaste la firma.
This wallet is not an admin. Access denied.|Esta cartera no es administradora. Acceso denegado.
MetaMask not detected. Install it to continue.|No se detectó MetaMask. Instálalo para continuar.
Enter a valid 0x address to ban.|Introduce una dirección 0x válida para bloquear.
Report deleted|Reporte borrado
No message|Sin mensaje
Unknown|Desconocido
just now|hace un momento
Processing…|Procesando…
No account is currently suspended.|No hay ninguna cuenta suspendida ahora mismo.
No reports match the filter.|Ningún reporte coincide con el filtro.
No reports yet. Good news.|No hay reportes todavía. Buena señal.
Loading case file…|Cargando expediente…
The reporting player did not provide details.|El jugador que reportó no escribió detalles.
Warning message (sent to the in-game mailbox and by email if configured)|Mensaje de la advertencia (se envía al buzón del juego y, si hay correo configurado, también por email)
Dismiss marks the report as dismissed and retains the record for later review. Delete permanently removes it.|"Quitar de la lista" marca el reporte como descartado y deja el rastro para futuras revisiones. "Borrar para siempre" lo elimina de verdad.
Suspension lifted|Suspensión levantada
Account banned and removed from the game|Cuenta baneada y expulsada del juego
Ban removed|Baneo retirado
Report dismissed (no sanction)|Reporte descartado (sin sanción)
Reported|Reportado
User name|Nombre de usuario
No collection yet|Aún no hay colecciones
No pieces yet|Aún no hay piezas
No transfers yet|Sin movimientos todavía
No payments yet|Sin cobros todavía
No operations pending|No hay operaciones pendientes
System owner|Owner del sistema
Contract administrator|Administrador del contrato
Every piece|Cada pieza
Ready to send|Listo para enviar
Actions|Acciones
Collection created|Colección creada
Edit|Editar
Edit collection|Editar colección
Edit piece|Editar pieza
New collection|Nueva colección
Create|Crear
Attributes|Atributos
Symbol|Símbolo
Delegate|Delegado
Total supply|Suministro total
Supply limit|Límite de emisión
Collection limit|Límite de la colección
Contract type|Tipo del contrato
Type key|Clave de tipo
Representative|Representante
Inherited|Heredado
No royalty|Sin royalty
No linked accounts|Sin cuentas vinculadas
Draft|Borrador
Selected|Seleccionado
Select|Seleccionar
Transfer|Transferir
Issue|Emitir
Confirm hash|Confirmar hash
Register hash|Registrar hash
Sending|Enviando
Confirmed|Confirmado
Paused|Pausado
Retry|Reintentar
Loading the catalog…|Cargando catálogo…
No results|Sin resultados
No pieces match the filter.|Ninguna pieza coincide con el filtro.
No collections match the filter.|Ninguna colección coincide con el filtro.
No history for the selected filters.|No hay historial para los filtros elegidos.
Collection representative|Representante de la colección
Source|Origen
Destination|Destino
Payer address|Dirección del pagador
Receiver address|Dirección del receptor
Transaction hash|Hash de transacción
Image|Imagen
Choose files|Elegir archivos
Add attribute|Añadir atributo
Attribute|Atributo
Value|Valor
Owners|Propietarios
OWNERSHIP|TENENCIA
Every piece of a collection, with the in-game name and wallet of whoever holds it.|Cada pieza de una colección, con el nombre en el juego y la cartera de quien la tiene.
Name, user, wallet or #ID…|Nombre, usuario, cartera o #ID…
In-game name|Nombre en el juego
Public|Pública
Private|Privada
Make public|Hacer pública
Make private|Hacer privada
Change images by #|Cambiar imágenes por #
Danger zone|Zona de peligro
Delete collection…|Eliminar colección…
Delete piece…|Eliminar pieza…
Burn on-chain…|Quemar en cadena…
Profile image|Imagen de perfil
Cover|Portada
No image|Sin imagen
Visibility in the game|Visibilidad en el juego
Private · only in this panel|Privada · solo en este panel
Public · shown in the game NFT panel|Pública · se ve en el panel NFT del juego
Change the image of this piece|Cambiar imagen de esta pieza
Delete piece|Eliminar pieza
Upload and apply|Subir y aplicar
Apply to all|Aplicar a todas
Sign burn|Firmar quema
Loading owners…|Cargando propietarios…
Economy & treasuries|Economía y tesoros
Both treasuries, the Gold price index, inflation, the three coins and Gold purchases with zkLTC.|Los dos tesoros, el índice del precio del oro, la inflación, las tres monedas y las compras de oro con zkLTC.
The circular-economy treasury (1.5% of every market fee and the exchange fees) and the coin drops for free and VIP players.|El tesoro de la economía circular (el 1,5 % de cada comisión de mercado y las comisiones de cambio) y las monedas que sueltan los monstruos a jugadores free y VIP.
Circular-economy treasury|Tesoro de la economía circular
Game treasury|Tesoro del juego
Player rewards|Recompensas de jugadores
Game income|Ingresos del juego
Game treasury income, last 30 days|Ingresos del tesoro del juego, últimos 30 días
Economy health|Salud de la economía
Gold price (zkLTC)|Precio del oro (zkLTC)
Daily inflation|Inflación diaria
Coins in circulation · index (day 1 = 100)|Monedas en circulación · índice (día 1 = 100)
Gold purchases with zkLTC|Compras de oro con zkLTC
Gold price & purchase rules|Precio del oro y reglas de compra
Gold purchases open|Compras de oro abiertas
Base price (zkLTC per 1 Gold)|Precio base (zkLTC por 1 de oro)
Sensitivity to 7-day inflation (×)|Sensibilidad a la inflación de 7 días (×)
Maximum price change per day (%)|Cambio máximo del precio por día (%)
Daily Gold limit per player (stable)|Límite diario de oro por jugador (estable)
Daily Gold limit when overheated|Límite diario de oro si se recalienta
Minimum purchase (Gold)|Compra mínima (oro)
Treasury wallet that receives zkLTC (empty = the server wallet)|Cartera del tesoro que recibe el zkLTC (vacía = la del servidor)
Take a snapshot now|Tomar la foto ahora
Game treasury: deposit or withdraw|Tesoro del juego: ingresar o retirar
Deposit into the game treasury|Ingresar al tesoro del juego
Withdraw from the game treasury|Retirar del tesoro del juego
Game treasury movements|Movimientos del tesoro del juego
Map travel|Viajes del mapa
Revive potions|Pociones de revivir
Game shop|Tienda del juego
Price of 1 Gold today|Precio de 1 oro hoy
Inflation, 1 day|Inflación, 1 día
Inflation, 7 days|Inflación, 7 días
Daily Gold limit per player|Límite diario de oro por jugador
Gold in circulation|Oro en circulación
Silver in circulation|Plata en circulación
Bronze in circulation|Bronce en circulación
Total money (in bronze)|Dinero total (en bronce)
Collecting data|Reuniendo datos
Deflation|Deflación
Stable|Estable
Warming up|Calentándose
Overheated|Recalentada
Quoted|Cotizada
Paid · waiting|Pagada · esperando
Credited|Acreditada
Failed|Fallida
Gold purchase|Compra de oro
No Gold purchases yet.|Aún no hay compras de oro.
From exchange fees|De las comisiones de cambio
From map travel (30%)|De los viajes del mapa (30 %)
zkLTC received for Gold|zkLTC recibido por oro
Gold sold|Oro vendido
Two treasuries. The circular-economy treasury pays the coins monsters drop; the game treasury keeps the game's income. Shop and P2P fees are 5%: 1.5% circular and 3.5% game. Map travel (the world map and the friends button) is split like the market fees: 30% circular and 70% game. Exchange fees go to the circular treasury; VIP and revive potions go to the game treasury.|Dos tesoros. El de la economía circular paga las monedas que sueltan los monstruos; el del juego guarda los ingresos del juego. Las comisiones de la tienda y del P2P son del 5 %: 1,5 % al circular y 3,5 % al del juego. Los viajes del mapa (el mapa del mundo y el botón de amigos) se reparten como las comisiones del mercado: 30 % al circular y 70 % al del juego. Las comisiones de cambio van al tesoro circular; el VIP y las pociones de revivir van al tesoro del juego.
From the game shop (1.5%)|De la tienda del juego (1,5 %)
From the P2P market (1.5%)|Del mercado P2P (1,5 %)
P2P market|Mercado P2P
Its incentive settings live in the Treasury & incentives tool.|Sus incentivos se ajustan en la herramienta Tesoro e incentivos.
Bronze per day by source. Hover a day for its numbers.|Bronce por día y por origen. Pasa el ratón por un día para ver sus cifras.
What every player sees in the Currency panel. Snapshot every hour.|Lo que ve cada jugador en el panel de monedas. Se toma una foto cada hora.
Each purchase is checked on-chain: from the player's wallet, to the treasury wallet, at least the quoted amount, one time per transaction.|Cada compra se comprueba en la cadena: sale de la cartera del jugador, llega a la cartera del tesoro, por al menos lo cotizado y una sola vez por transacción.
Amount (bronze)|Cantidad (bronce)
The last 40 entries: fees, travel, VIP, revive potions, Gold purchases and adjustments.|Los últimos 40 movimientos: comisiones, viajes, VIP, pociones de revivir, compras de oro y ajustes.
Last updated ·|Última actualización ·
purchases|compras
Game treasury income by day and source|Ingresos del tesoro del juego por día y origen
Gold purchases|Compras de oro
Inflation appears after the second day of data.|La inflación aparece a partir del segundo día de datos.
no data|sin datos
Payments go to|Los pagos van a
(server wallet)|(cartera del servidor)
No treasury wallet: purchases cannot open until one is set.|Sin cartera del tesoro: las compras no se abren hasta que pongas una.
Taking a snapshot…|Tomando la foto…
Snapshot taken.|Foto tomada.
Could not take the snapshot.|No se pudo tomar la foto.
Type an amount.|Escribe una cantidad.
Write a reason (3 characters or more).|Escribe un motivo (3 caracteres o más).
Applying…|Aplicando…
Done.|Hecho.
The game treasury does not have that much.|El tesoro del juego no tiene tanto.
Could not apply.|No se pudo aplicar.
Quoted zkLTC|zkLTC cotizado
Paid zkLTC|zkLTC pagado
State|Estado
Gold price|Precio del oro
No price history yet.|Aún no hay historial de precios.
No coins in circulation yet.|Aún no hay monedas en circulación.
Shop & drop audit|Auditoría de tienda y suelo
Grassland Forest · Shop & drop audit|Grassland Forest · Auditoría de tienda y suelo
Who bought and sold, what it cost and whether it was paid. Every shop and P2P error, every drop and who picked it up, and every attempt to get around the level rules.|Quién compró y vendió, cuánto costó y si se pagó. Cada fallo de la tienda y del P2P, cada objeto soltado y quién lo recogió, y cada intento de saltarse los niveles.
Who bought and sold, what it cost and if it was paid; shop and P2P errors; who picked up each drop and from whom; drop bans and level attempts.|Quién compró y vendió, cuánto costó y si se pagó; fallos de la tienda y del P2P; quién recogió cada objeto soltado y de quién; castigos para soltar e intentos por nivel.
Shop audit|Auditoría de la tienda
Drop explorer|Explorador del suelo
Attempts & alerts|Intentos y alertas
Sections|Secciones
Show|Mostrar
Problems|Problemas
Errors|Errores
Wallet, username or item|Cartera, usuario u objeto
Search the shop audit|Buscar en la auditoría de la tienda
Charged = what the player's game counted. Expected = the server's price table. Paid = what the server saw change in the player's balance (checked 90 seconds after the operation ends).|Cobrado = lo que contó el juego del jugador. Esperado = la tabla de precios del servidor. Pagado = lo que el servidor vio cambiar en el saldo del jugador (se mira 90 segundos después de terminar).
Load older|Cargar anteriores
Balance increases with no shop operation|Saldos que subieron sin operación de tienda
Gold, Silver or Bronze that went up through the game client with no purchase, sale or refund around it. Worth a look: it can be a bug or a cheat.|Oro, plata o bronce que subió desde el cliente del juego sin ninguna compra, venta o reembolso alrededor. Merece una mirada: puede ser un fallo o una trampa.
24 h|24 h
30 days|30 días
Search a wallet (0x…) or a username|Busca una cartera (0x…) o un nombre de usuario
Search a player in the drop explorer|Buscar un jugador en el explorador del suelo
Latest drops|Últimos objetos soltados
Every pile a player dropped on the ground. Click a row to follow it: who dropped it, who picked it up and who it went to next. Monster drops are not here.|Cada montón que un jugador soltó en el suelo. Pulsa una fila para seguirlo: quién lo soltó, quién lo recogió y a quién pasó después. Lo que sueltan los monstruos no está aquí.
Picked up|Recogido
Alert type|Tipo de alerta
Not reviewed|Sin revisar
Wallet or username|Cartera o usuario
Search alerts|Buscar alertas
Repeated attempts are grouped: “Times” counts them. Marking one as reviewed hides it until the player tries again.|Los intentos repetidos se agrupan: “Veces” los cuenta. Marcar uno como revisado lo oculta hasta que el jugador lo intente otra vez.
All alert types|Todos los tipos de alerta
Shop operations, 24 h|Operaciones de tienda, 24 h
Open problems|Problemas abiertos
Never finished|Sin terminar
P2P errors, 24 h|Fallos del P2P, 24 h
Drops, 24 h|Soltados, 24 h
Picked up, 24 h|Recogidos, 24 h
Banned from dropping|Castigados para soltar
Alerts not reviewed|Alertas sin revisar
Price differs from the table|El precio no es el de la tabla
Total differs|El total no cuadra
Wrong currency|Moneda equivocada
Fee differs|La comisión no cuadra
Below the item level|Por debajo del nivel del objeto
Bought a sell-only item|Compró un objeto que solo se vende
Unknown item|Objeto desconocido
Refund differs|El reembolso no cuadra
Confirmed, not saved|Confirmado, sin guardar
Payout differs|El pago no cuadra
Charge not seen by the server|El servidor no vio el cobro
Charge differs from the server|El cobro no es el que vio el servidor
In progress|En curso
Partial|Parcial
Refunded|Reembolsada
Rejected|Rechazada
Not sold|No vendida
Already spent|Ya gastada
Pick-up below the item level|Recoger por debajo del nivel del objeto
Drop while suspended or blocked|Soltar estando suspendido o bloqueado
Shop purchase below the item level|Compra en la tienda por debajo del nivel
P2P purchase below the item level|Compra P2P por debajo del nivel
Shop price mismatch|Precio de tienda que no cuadra
Shop charge not matching|Cobro de tienda que no cuadra
Shop error|Fallo de la tienda
P2P server error|Fallo del servidor en el P2P
Top-up claim with another player’s transaction|Reclamo de recarga con la transacción de otro jugador
Top-up claim paid from another wallet|Reclamo de recarga pagada desde otra cartera
On the ground|En el suelo
Vanished|Desaparecido
Buy|Compra
Sell|Venta
with|con
units confirmed|unidades confirmadas
unit|unidad
fee|comisión
paid|pagado
seller gets|recibe el vendedor
refund|reembolso
Not in the price table|No está en la tabla de precios
Atomic on the server ✓|Atómica en el servidor ✓
Waiting|Esperando
Nothing charged|No se cobró nada
Checking…|Comprobando…
Overlaps another operation|Se solapa con otra operación
seen|visto
✗ Not seen|✗ No visto
expected|esperado
≠ Different|≠ Distinto
✓ Matches|✓ Cuadra
None|Ninguno
Reviewed ✓|Revisada ✓
Mark reviewed|Marcar revisada
Note for this review (optional):|Nota de esta revisión (opcional):
came from another drop|venía de otro soltado
passed on|pasó a otro
No player matches that search.|Ningún jugador coincide con la búsqueda.
Several players match:|Varios jugadores coinciden:
Dropping|Soltar objetos
Dropped / picked up|Soltados / recogidos
Active until|Activo hasta
Can drop items|Puede soltar objetos
Blocked from dropping|Bloqueado para soltar
Suspended until|Suspendido hasta
Latest attempts|Últimos intentos
Drop permission|Permiso para soltar
Only affects items this player drops on the ground. Monster drops are never affected.|Solo afecta a lo que este jugador suelta en el suelo. Lo que sueltan los monstruos nunca se toca.
Days must be between 1 and 3650.|Los días van de 1 a 3650.
Suspend|Suspender
Block for good|Bloquear para siempre
Allow again|Volver a permitir
Dropped by this player|Soltado por este jugador
This player has not dropped anything.|Este jugador no ha soltado nada.
This player has not picked anything up.|Este jugador no ha recogido nada.
This drop|Este soltado
Before|Antes
After|Después
Drop trail|Rastro del objeto
Who dropped it, who picked it up and who they passed it to. A drop is linked to an earlier one when the player had picked up that same item before dropping it.|Quién lo soltó, quién lo recogió y a quién se lo pasó. Un soltado se enlaza con uno anterior cuando el jugador había recogido ese mismo objeto antes de soltarlo.
Could not load the trail.|No se pudo cargar el rastro.
needs Lv.|necesita Nv.
has Lv.|tiene Nv.
dropped by|soltado por
blocked|bloqueado
suspended until|suspendido hasta
first|primera
Charged / paid|Cobrado / pagado
Expected|Esperado
Server check|Comprobación del servidor
Warnings|Avisos
Review|Revisión
Before → after|Antes → después
Change|Cambio
In bronze|En bronce
Dropped|Soltado
Dropped by|Soltado por
Picked up by|Recogido por
Map|Mapa
Chain|Cadena de manos
Last time|Última vez
Times|Veces
No operations yet.|Aún no hay operaciones.
Nothing to review here.|Nada que revisar aquí.
No unexplained balance increases in this period.|No hay subidas de saldo sin explicar en este periodo.
No drops yet.|Aún no se ha soltado nada.
No alerts yet.|Aún no hay alertas.
No alerts left to review.|No quedan alertas por revisar.
Could not load the audit.|No se pudo cargar la auditoría.
This backend does not have the audit routes yet. Update server2.js.|Este backend aún no tiene las rutas de la auditoría. Actualiza server2.js.
All paid or credited|Todas las pagadas o acreditadas
Quoted, not paid|Cotizada, sin pagar
Wallet that receives zkLTC (empty = your administrator wallet)|Cartera que recibe el zkLTC (vacía = tu cartera de administrador)
Wallet, username or transaction hash|Cartera, usuario o hash de la transacción
Search top-ups|Buscar recargas
zkLTC received|zkLTC recibido
Credited top-ups|Recargas acreditadas
Gold credited|Oro acreditado
Paid, waiting|Pagadas, esperando
Claimed with a hash|Reclamadas con el hash
claimed by the player with the hash|reclamada por el jugador con el hash
re-checked by|revisada por
Re-check on-chain|Revisar en la cadena
Checking the transaction…|Comprobando la transacción…
Credited:|Acreditado:
Not credited.|No se acreditó.
The transaction is not confirmed yet.|La transacción aún no está confirmada.
Could not check it.|No se pudo comprobar.
Could not load the top-ups.|No se pudieron cargar las recargas.
Action|Acción
Shop & P2P economy|Economía de la tienda y del P2P
Grassland Forest · Shop & P2P economy|Grassland Forest · Economía de la tienda y del P2P
How every shop price moved with inflation and demand, what players pay on P2P, and the default price of each item in Gold, Silver or Bronze.|Cómo se movió cada precio de la tienda con la inflación y la demanda, lo que pagan los jugadores en el P2P y el precio por defecto de cada objeto en oro, plata o bronce.
Three treasuries, burns, the price index, inflation, death and crafting prices, the three coins and Gold purchases with zkLTC.|Tres tesoros, quemas, el índice de precios, la inflación, los precios de la muerte y del crafteo, las tres monedas y las compras de oro con zkLTC.
One connected wallet. Twelve tools.|Una cartera conectada. Doce herramientas.
All twelve tools are available below.|Las doce herramientas están disponibles abajo.
Out of circulation|Fuera de circulación
Reserve fund|Fondo de reserva
Burn coins|Quemar monedas
Destroy coins from a treasury. The projection updates while you type: inflation, the top-up Gold price and the shop price index. A burn cannot be undone.|Destruye monedas de un tesoro. La proyección se actualiza mientras escribes: la inflación, el precio del oro de recarga y el índice de precios de la tienda. Una quema no se puede deshacer.
Treasury|Tesoro
Use the whole balance|Usar todo el saldo
Supply, burns and the price index|Oferta, quemas e índice de precios
Active money = players + circular treasury. Total supply = every coin, treasuries included. Net inflation subtracts the value of destroyed items (trash, expired drops): they can no longer be sold to the shop for new coins. Shop, death, smelting and crafting prices follow the price index.|Dinero activo = jugadores + tesoro circular. Oferta total = todas las monedas, tesoros incluidos. La inflación neta resta el valor de los objetos destruidos (basura, objetos caducados en el suelo): ya no se pueden vender a la tienda por monedas nuevas. Los precios de la tienda, de la muerte, de fundir y de craftear siguen el índice de precios.
Price index (1 = default prices)|Índice de precios (1 = precios por defecto)
Treasury balances|Saldos de los tesoros
Burns and sinks per day (bronze)|Quemas y sumideros por día (bronce)
Price index, death and service prices|Índice de precios, muerte y servicios
Prices follow the economy (price index)|Los precios siguen la economía (índice de precios)
Sensitivity to net inflation (×)|Sensibilidad a la inflación neta (×)
Maximum index change per day (%)|Cambio máximo del índice por día (%)
Item demand effect, ± (%)|Efecto de la demanda del objeto, ± (%)
Weight of destroyed items (%)|Peso de los objetos destruidos (%)
Death (paid to the reserve fund)|Muerte (se paga al fondo de reserva)
First revive (silver, default price)|Primer revivir (plata, precio por defecto)
Each death in 24 h multiplies by|Cada muerte en 24 h multiplica por
Maximum (silver, default price)|Máximo (plata, precio por defecto)
Smelting and crafting (paid to the game treasury)|Fundir y craftear (se paga al tesoro del juego)
Smelting fee (% of the ingot value)|Tarifa de fundir (% del valor del lingote)
Minimum smelting fee (bronze)|Tarifa mínima de fundir (bronce)
Crafting fee (% of the item value)|Tarifa de craftear (% del valor del objeto)
Minimum crafting fee (bronze)|Tarifa mínima de craftear (bronce)
Recalculate prices now|Recalcular los precios ahora
Reserve fund: deposit or withdraw|Fondo de reserva: meter o sacar
Deposit into the reserve fund|Meter en el fondo de reserva
Withdraw from the reserve fund|Sacar del fondo de reserva
Burn history|Historial de quemas
Coins burned from treasuries, monster coins nobody picked up in 5 minutes, items thrown in the trash bin and dropped items nobody picked up in 5 minutes. Last 30 days by source:|Monedas quemadas de los tesoros, monedas de monstruos que nadie recogió en 5 minutos, objetos tirados al bote de basura y objetos soltados que nadie recogió en 5 minutos. Últimos 30 días por origen:
yesterday ×|ayer ×
drives prices|mueve los precios
players + circular treasury|jugadores + tesoro circular
every coin that exists|todas las monedas que existen
Smelt|Fundir
Craft|Craftear
Nothing burned yet.|Todavía no se ha quemado nada.
change|cambio
of the treasury balance|del saldo del tesoro
the treasury is empty|el tesoro está vacío
Game and reserve funds are already out of circulation: burning them lowers the total supply, not the money players hold.|El tesoro del juego y el fondo de reserva ya están fuera de circulación: quemarlos baja la oferta total, no el dinero que tienen los jugadores.
target|objetivo
target ×|objetivo ×
Balance:|Saldo:
Burn|Quemar
from the|del
This cannot be undone: the coins are destroyed.|No se puede deshacer: las monedas se destruyen.
Burning…|Quemando…
Burned:|Quemado:
Could not burn.|No se pudo quemar.
Death in 24 h|Muerte en 24 h
Revive cost (silver)|Precio de revivir (plata)
Saved. Death, smelting and crafting prices use it now; shop prices follow at the next daily snapshot or when you recalculate.|Guardado. Los precios de la muerte, de fundir y de craftear lo usan ya; los de la tienda, con la próxima foto del día o al recalcular.
Recalculate today's price index and every shop price now? Players see the new prices the next time they open the shop.|¿Recalcular ahora el índice de precios de hoy y todos los precios de la tienda? Los jugadores los verán la próxima vez que abran la tienda.
Recalculating…|Recalculando…
Done. Price index ×|Hecho. Índice de precios ×
Could not recalculate.|No se pudo recalcular.
The reserve fund does not have that much.|El fondo de reserva no tiene tanto.
Price index|Índice de precios
default prices|precios por defecto
The index starts with the first daily snapshot.|El índice empieza con la primera foto del día.
Active money|Dinero activo
Net|Neta
Circular|Circular
Game|Juego
Reserve|Reserva
No treasury history yet.|Todavía no hay historial de los tesoros.
Burns and sinks per day|Quemas y sumideros por día
Coins burned|Monedas quemadas
Items destroyed|Objetos destruidos
Deaths → reserve|Muertes → reserva
Smelting & crafting|Fundir y craftear
Nothing burned or collected yet.|Todavía no se ha quemado ni cobrado nada.
Price index today|Índice de precios hoy
Net inflation, 7 days|Inflación neta, 7 días
Active money inflation, 7 days|Inflación del dinero activo, 7 días
Total supply inflation, 7 days|Inflación de la oferta total, 7 días
Active money (bronze)|Dinero activo (bronce)
Total supply (bronze)|Oferta total (bronce)
Items destroyed, 7 days (bronze value)|Objetos destruidos, 7 días (valor en bronce)
Coins burned from treasuries|Monedas quemadas de los tesoros
From deaths (revives)|De muertes (revivir)
Death payments, 30 days|Pagos por muerte, 30 días
Smelting fees, 30 days|Tarifas de fundir, 30 días
Crafting fees, 30 days|Tarifas de craftear, 30 días
Net inflation, 7 days (drives prices)|Inflación neta, 7 días (mueve los precios)
Top-up Gold price, tomorrow (zkLTC)|Precio del oro de recarga, mañana (zkLTC)
Shop price index, tomorrow|Índice de precios de la tienda, mañana
Burned from a treasury|Quemado de un tesoro
Monster coins nobody picked up|Monedas de monstruos que nadie recogió
Trash bin|Bote de basura
Dropped item nobody picked up|Objeto soltado que nadie recogió
When (UTC)|Cuándo (UTC)
Treasury / item|Tesoro / objeto
Bronze value|Valor en bronce
Player / detail|Jugador / detalle
Inflation|Inflación
Daily|Diaria
Net, 7 days|Neta, 7 días
Coins in circulation, index|Monedas en circulación, índice
Every game shop price is its default price × the price index (net inflation) × the item's demand. Change the default price of any shop item in Gold, Silver or Bronze; items the shop does not sell have a reference value (used for burns, smelting, crafting and P2P stats). The P2P market sets its own prices: here you see what players pay.|Cada precio de la tienda del juego es su precio por defecto × el índice de precios (inflación neta) × la demanda del objeto. Cambia el precio por defecto de cualquier objeto de la tienda en oro, plata o bronce; lo que la tienda no vende tiene un valor de referencia (para quemas, fundir, craftear y las estadísticas del P2P). El mercado P2P pone sus propios precios: aquí ves lo que pagan los jugadores.
Items and prices|Objetos y precios
Changes are measured on the buy price (or the sell price when the shop only buys the item). Select an item to see its charts and to change its default price.|Los cambios se miden sobre el precio de compra (o el de venta cuando la tienda solo lo compra). Elige un objeto para ver sus gráficos y cambiar su precio por defecto.
All items|Todos los objetos
Sold in the game shop|Se venden en la tienda del juego
Reference values only|Solo valores de referencia
Changed by an admin|Cambiados por un administrador
Moved more than 5% in 30 days|Se movieron más de un 5 % en 30 días
Traded on P2P|Con ventas en el P2P
Sort by name|Ordenar por nombre
Biggest rise (30 days)|Mayor subida (30 días)
Biggest fall (30 days)|Mayor bajada (30 días)
Most P2P volume|Más volumen en el P2P
Most bought in the shop (7 days)|Más comprados en la tienda (7 días)
Price history (game shop)|Historial de precio (tienda del juego)
P2P: daily median price|P2P: precio mediano del día
Game shop: units bought and sold per day|Tienda del juego: unidades compradas y vendidas por día
Default price|Precio por defecto
Currency|Moneda
Buy price (what players pay)|Precio de compra (lo que pagan los jugadores)
Sell price (what the shop pays)|Precio de venta (lo que paga la tienda)
Follows the economy (price index and demand)|Sigue la economía (índice de precios y demanda)
Save default price|Guardar el precio por defecto
Restore the original price|Volver al precio original
Search an item|Buscar un objeto
Filter|Filtro
Sort|Orden
No items match.|Ningún objeto coincide.
custom|a medida
fixed|fijo
reference value|valor de referencia
Game shop item|Objeto de la tienda del juego
Not sold in the shop · reference value|No se vende en la tienda · valor de referencia
level|nivel
demand ×|demanda ×
price index ×|índice de precios ×
Price history|Historial de precio
default|por defecto
No price history yet: the first point is written with the next daily snapshot.|Todavía no hay historial: el primer punto se escribe con la próxima foto del día.
P2P daily median|Mediana diaria del P2P
P2P median|Mediana del P2P
No P2P sales in the last 90 days.|Sin ventas en el P2P en los últimos 90 días.
Shop units per day|Unidades de la tienda por día
Bought|Compradas
Sold|Vendidas
Nobody bought or sold it in the shop in the last 30 days.|Nadie lo compró ni lo vendió en la tienda en los últimos 30 días.
Reference value (per unit)|Valor de referencia (por unidad)
The price players see today = default price × price index × demand (unless it does not follow the economy). Players see a change the next time they open the shop.|El precio que ven hoy los jugadores = precio por defecto × índice de precios × demanda (salvo que no siga la economía). Los jugadores ven el cambio la próxima vez que abren la tienda.
The shop does not sell this item. Its reference value is what it is worth when it is burned, smelted or crafted.|La tienda no vende este objeto. Su valor de referencia es lo que vale cuando se quema, se funde o se craftea.
The sell price must be lower than the buy price.|El precio de venta tiene que ser menor que el de compra.
Saved. The chart shows the new point.|Guardado. El gráfico enseña el punto nuevo.
Go back to the original default price of this item?|¿Volver al precio por defecto original de este objeto?
Restoring…|Volviendo…
Restored.|Restaurado.
Could not restore.|No se pudo restaurar.
Items in the game shop|Objetos en la tienda del juego
Default prices changed by admins|Precios por defecto cambiados por administradores
Average change, 30 days|Cambio medio, 30 días
Units bought in the shop, 7 days|Unidades compradas en la tienda, 7 días
P2P sales, 14 days|Ventas en el P2P, 14 días
Buy today|Compra hoy
Sell / value today|Venta / valor hoy
Trend (60 days)|Tendencia (60 días)
P2P median (14 d)|Mediana P2P (14 d)
Shop 7 d: bought / sold|Tienda 7 d: compradas / vendidas
Buy price today|Precio de compra hoy
Sell price today|Precio de venta hoy
Reference value today|Valor de referencia hoy
Change, 30 days|Cambio, 30 días
Market value (burns, services)|Valor de mercado (quemas, servicios)
P2P median, 14 days|Mediana P2P, 14 días
Players will pay today:|Los jugadores pagarán hoy:
The shop will pay today:|La tienda pagará hoy:
Worth today:|Vale hoy:
Factor (index × demand):|Factor (índice × demanda):
What missions pay|Lo que pagan las misiones
Coins paid per day (bronze value)|Monedas pagadas por día (valor en bronce)
Missions completed and players per day|Misiones completadas y jugadores por día
Missions completed, 7 days|Misiones completadas, 7 días
Gold paid, 7 days|Oro pagado, 7 días
Silver paid, 7 days|Plata pagada, 7 días
Bronze paid, 7 days|Bronce pagado, 7 días
Total, 7 days (bronze value)|Total, 7 días (valor en bronce)
Player (30 days)|Jugador (30 días)
the server does not have this chart yet|el servidor todavía no tiene este gráfico
Bronze min|Bronce mínimo
Bronze max|Bronce máximo
paid in Bronze|se paga en bronce
Bronze|Bronce
`;
  const supplements = `
Use a percentage from 0 to 100, with up to two decimal places.|Usa un porcentaje entre 0 y 100, con hasta dos decimales.
Royalty cannot exceed 100%.|El royalty no puede superar el 100 %.
Use a list with up to 200 attributes per piece.|Usa una lista con un máximo de 200 atributos por pieza.
Each attribute needs a name of up to 100 characters and a text or numeric value of up to 500 characters.|Cada atributo necesita un nombre de hasta 100 caracteres y un valor de texto o número de hasta 500 caracteres.
Enter only your API's HTTPS origin; HTTP is allowed on localhost for testing.|Indica solo el origen HTTPS de tu API; para pruebas se permite HTTP en localhost.
Could not complete the operation.|No se pudo completar la operación.
The session changed. Reconnect your wallet.|La sesión cambió. Reconecta la cartera.
The API did not return JSON. Check that server2.js is up to date.|La API no devolvió JSON. Comprueba que server2.js esté actualizado.
The session changed.|La sesión cambió.
The session expired. Connect again.|La sesión expiró. Conecta de nuevo.
This account cannot access the panel.|Esta cuenta no tiene acceso al panel.
The backend did not return a CSRF token.|El backend no devolvió el token CSRF.
The connected account changed. Verify access again.|Cambió la cuenta conectada. Verifica el acceso de nuevo.
The wallet network changed. Verify access again.|Cambió la red de la cartera. Verifica el acceso de nuevo.
The wallet disconnected.|La cartera se desconectó.
The backend session belongs to another wallet. Connect the administrator wallet.|La sesión del backend corresponde a otra cartera. Conecta la administradora.
Open this page with an EVM wallet installed, such as MetaMask.|Abre esta página con una cartera EVM instalada, como MetaMask.
No account selected.|No elegiste una cuenta.
Review and sign the access message in your wallet…|Verifica y firma el mensaje de acceso en tu cartera…
Invalid nonce.|Nonce inválido.
The account changed while signing.|La cuenta cambió durante la firma.
The session does not match your wallet.|La sesión no corresponde a tu cartera.
Wallet verified. Welcome to the studio.|Cartera verificada. Bienvenido al estudio.
This query contains partial data or pending synchronization. Review Contract & permissions and catalog limits before exporting or interpreting totals.|La consulta contiene datos parciales o una sincronización pendiente. Revisa Contrato y permisos y los límites del catálogo antes de exportar o interpretar totales.
Your next story starts here.|Tu próxima historia empieza aquí.
Your collection archive|Tu archivo de colecciones
Addresses with on-chain pieces|Direcciones con piezas en cadena
Your first collection starts here|Tu primera colección empieza aquí
Confirmed issues and transfers will appear here.|Aquí aparecerán las emisiones y transferencias confirmadas.
No collections in this view|No hay colecciones en esta vista
Create a collection or adjust the filters.|Crea una colección o cambia los filtros.
No pieces in this view|No hay piezas en esta vista
Choose a collection and add images to get started.|Selecciona una colección y agrega imágenes para comenzar.
Issuance|Emisión
Observed in catalog|Observadas en el catálogo
Pairs with transfers|Pares con transferencias
No confirmed transfers yet.|Todavía no hay transferencias confirmadas.
No verified payments recorded.|No hay cobros verificados registrados.
Transfers in the last fourteen days|Transferencias de los últimos catorce días
Verified payments in the last fourteen days|Cobros verificados de los últimos catorce días
Rules by collection|Reglas por colección
Backend configuration|Configuración en el backend
Per-piece exceptions|Excepciones por pieza
The contract does not record sales|El contrato no registra ventas
Operation|Operación
No operations yet|Sin operaciones todavía
Operations prepared in the backend will appear here.|Las operaciones preparadas en el backend aparecerán aquí.
Invalid pagination response.|Respuesta de paginación inválida.
Read only|Solo lectura
This collection is delegated. Only its delegate and the system owner may modify it here.|Esta colección está delegada. Solo su delegado y el owner del sistema pueden modificarla en el panel.
Configure collection|Configurar colección
Pending on-chain configuration.|Pendiente de configurar en cadena.
Invalid royalty receiver.|Receptor de royalties inválido.
Enter the royalty receiver.|Indica el receptor del royalty.
Invalid representative address.|Dirección del representante inválida.
Enter a collection name.|Escribe el nombre de la colección.
The limit must be a positive integer.|El límite debe ser un entero positivo.
Change collection status|Cambiar estado de la colección
Collection updated.|Colección actualizada.
Collection created. Configure its type on chain before issuing pieces.|Colección creada. Configura su tipo en cadena antes de emitir piezas.
Prepare issuance|Preparar emisión
Invalid receiver.|Receptor inválido.
Enter a royalty receiver.|Indica un receptor de royalties.
You need an active collection with management permission to add images.|Necesitas una colección activa con permiso de gestión para agregar imágenes.
Select at most 100 images at a time.|Selecciona como máximo 100 imágenes a la vez.
Select at least one image.|Selecciona al menos una imagen.
Your selection contains a delegated collection you can only view.|La selección incluye una colección delegada que solo puedes consultar.
No pieces in the selected scope.|No hay piezas en el alcance seleccionado.
Enter a valid receiver.|Indica un receptor válido.
Each collection's rule will be restored.|Se restaurará la regla de cada colección.
Enter a valid positive price with up to 18 decimal places.|Introduce un precio positivo válido, con hasta 18 decimales.
First issue a piece and set its royalty percentage and receiver.|Primero emite una pieza y configura su porcentaje y receptor de royalties.
Update server2.js to record verified payments.|Actualiza server2.js para registrar cobros verificados.
Record royalty payment|Registrar cobro de royalty
Could not load ethers.|No se pudo cargar ethers.
Use a native-currency price with up to 18 decimal places.|Usa un precio en moneda nativa con hasta 18 decimales.
The price must be positive.|El precio debe ser positivo.
The hash must be 32 bytes (0x and 64 hexadecimal characters).|El hash debe tener 32 bytes (0x y 64 caracteres hexadecimales).
Wait for or pause deliveries before changing the queue.|Espera o pausa los envíos antes de cambiar la cola.
You lack management permission for some selected pieces.|No tienes permiso de gestión sobre todas las piezas seleccionadas.
Waiting for confirmation…|Esperando confirmación…
Hash registration pending|Pendiente de registrar hash
Issue to recipient|Emitir al destinatario
All deliveries are already complete.|Todos los envíos ya fueron completados.
Select a piece in every row.|Selecciona una pieza en cada fila.
Could not load vendor/ethers.umd.min.js.|No se pudo cargar vendor/ethers.umd.min.js.
The wallet changed.|Cambió la cartera.
The wallet changed.|La cartera cambió.
Enter a valid 32-byte transaction hash.|Indica un hash de transacción válido de 32 bytes.
The backend did not return a valid operation.|El backend no devolvió una operación válida.
The backend operation does not match the expected contract.|La operación devuelta por el backend no corresponde al contrato esperado.
Configure collection on chain|Configurar colección en cadena
Sign configuration|Firmar configuración
Collection configured on chain.|Colección configurada en cadena.
Start deliveries|Comenzar envíos
Connection saved. Connect your wallet to this backend.|Conexión guardada. Conecta tu cartera con este backend.
Operation confirmed.|Operación confirmada.
Maximum 200 attributes.|Máximo 200 atributos.
Maximum 200 deliveries in a queue.|Máximo 200 envíos en una cola.
Pause the queue before importing.|Pausa la cola antes de importar.
The queue accepts up to 200 rows.|La cola admite un máximo de 200 filas.
Use valid block numbers.|Usa números de bloque válidos.
Range synchronized. More blocks remain; synchronize again to continue.|Tramo sincronizado. Hay más bloques; vuelve a sincronizar para continuar.
Synchronization complete.|Sincronización terminada.
IDENTITY AND RULES|IDENTIDAD Y REGLAS
Name *|Nombre *
Symbol (optional)|Símbolo (opcional)
On-chain piece limit|Límite de piezas en cadena
Reversible status|Estado reversible
Reference royalty (%)|Royalty de referencia (%)
Royalty receiver|Receptor de royalties
Collection representative / owner (optional)|Representante / dueño de la colección (opcional)
Unassigned|Sin asignar
Only the system owner assigns this representative. This grants neither global administration nor access to this panel.|Solo el owner del sistema asigna este representante. No concede administración global ni acceso a este panel.
Royalties and statuses are backend policies. Moving a collection to trash retains its pieces and history; restoring it does not change individual statuses.|Los royalties y estados son políticas del backend. Enviar una colección a la papelera conserva sus piezas e historial; restaurarla no cambia los estados individuales.
Type configured on chain.|Tipo configurado en cadena.
Configure on-chain limit|Configurar límite en cadena
Apply status|Aplicar estado
You can restore it. On-chain invoices are retained.|Podrás restaurarla. Las facturas en cadena se conservan.
Catalog ID|ID catálogo
Current invoice ID|ID factura actual
On-chain owner|Propietario en cadena
Not issued|Sin emitir
Name (optional)|Nombre (opcional)
Inherit from collection|Heredar de la colección
Custom for this piece|Personalizado para esta pieza
Individual royalty (%)|Royalty individual (%)
Individual receiver|Receptor individual
optional|opcionales
· optional|· opcionales
Up to 200 attributes per piece. You can add or remove rows.|Hasta 200 atributos por pieza. Puedes agregar y quitar filas.
Attribute name|Nombre del atributo
Trait, for example: rarity|Rasgo, por ejemplo: rareza
Attribute value|Valor del atributo
Remove attribute|Quitar atributo
Piece updated.|Pieza actualizada.
Prepare transfer|Preparar transferencia
NEW PIECES|NUEVAS PIEZAS
Destination collection|Colección de destino
Select your images|Selecciona tus imágenes
PNG, JPEG, WebP or GIF · maximum 600 000 bytes per image · up to 100 pieces per selection.|PNG, JPEG, WebP o GIF · máximo 600 000 bytes por imagen · hasta 100 piezas por selección.
Select NFT images|Seleccionar imágenes NFT
0 images selected|0 imágenes seleccionadas
Common description (optional)|Descripción común (opcional)
Common attributes are copied to every piece. You can customize them per image below. The backend assigns final IDs without reusing numbers.|Los atributos comunes se copian a cada pieza. Puedes personalizarlos por imagen abajo. Los #ID finales los asigna el backend, sin reutilizar números.
Save drafts|Guardar borradores
Optional name|Nombre opcional
Selected pieces|Piezas seleccionadas
All pieces in the current view|Todas las piezas de la vista actual
All loaded catalog pieces|Todas las piezas cargadas del catálogo
Scope|Alcance
Rule|Regla
Custom percentage|Porcentaje personalizado
Restore each collection's rule|Restaurar regla de cada colección
This sets reference percentages. It does not execute payments or add royalties to the contract.|Esto configura porcentajes de referencia. No ejecuta pagos ni añade royalties al contrato.
Apply|Aplicar
NATIVE PAYMENT VERIFICATION|VERIFICACIÓN DE PAGO NATIVO
Declared sale price · native currency|Precio de venta declarado · moneda nativa
Hash of an existing royalty payment|Hash del pago de royalty ya realizado
Verify and record|Verificar y registrar
Select a piece|Selecciona una pieza
Transfer existing piece|Transferir pieza existente
Destination reserved. Resume this operation.|Destino reservado. Reanuda esta operación.
Add a row, select pieces from the library or import CSV.|Agrega una fila, selecciona piezas en la biblioteca o importa un CSV.
1 unit|1 unidad
Saved data will be applied. This operation requires gas and a signature.|Se aplican los datos ya guardados. Esta operación requiere gas y una firma.
Each transaction requires a signature and gas. Drafts are reserved for the selected wallet and destination when started. Resume the same operation after an interruption; keep its hash if it was already sent.|Cada transacción requiere una firma y gas. Al comenzar, los borradores quedan reservados para la cartera y el destino elegidos. Si interrumpes el proceso, reanuda esta misma operación; conserva el hash si ya se envió.
Data updated.|Datos actualizados.
Panel closed.|Panel cerrado.
No permission|Sin permiso
The maximum duration cannot be less than the minimum.|La duración máxima no puede ser menor que la mínima.
Saved. Players can already see the change.|Guardado. Los jugadores ya lo están viendo.
Enter minutes from 1 to 1440.|Pon los minutos: de 1 a 1440.
The queue is full (maximum 40).|La cola está llena (40 como mucho).
Removed from queue.|Quitado de la cola.
Current weather ended; the next entry starts now.|Se corta lo de ahora y entra el siguiente.
It is daytime.|Es de día
It is nighttime.|Es de noche
Clock running (automatic)|Reloj en marcha (automático)
Clock stopped (manual)|Reloj QUIETO (manual)
Could not read the time|No se pudo leer la hora
It is daytime now.|Ya es de día.
It is nighttime now.|Ya es de noche.
The clock resumes from here.|El reloj vuelve a correr desde aquí.
Enter a time, for example 21:00.|Escribe una hora, por ejemplo 21:00.
Clear the entire queue?|¿Vaciar la cola entera?
Nothing scheduled. Current weather continues, then the automatic draw takes over.|Nada programado. Lo que haya en curso seguirá su camino y luego manda el sorteo.
Weather OFF|Clima APAGADO
No wind|Sin viento
No rain|Sin lluvia
No snow|Sin nieve
No sunlight|Sin sol
No clouds|Sin nubes
It will look like this (e.g. Wood Log)|Se verá así en el panel (ej. Madera Tronco)
It will look like this (e.g. Iron Ore)|Se verá así en el panel (ej. Mineral de Hierro)
Type BORRAR to confirm:|Escribe BORRAR para confirmar:
Could not get the nonce|No se pudo obtener el nonce
The nonce was already used; requesting a new one…|El nonce ya se había usado; pidiendo uno nuevo…
valid session|sesión válida
This wallet is not an administrator. Add it to ADMIN_ADDRESSES or grant admin in the contract.|Esa cartera no es administradora. Añádela a ADMIN_ADDRESSES o dale admin en el contrato.
Connect the administrator wallet to begin.|Conecta la cartera de administrador para empezar.
No missions for this day yet: create a new draft.|Ese día no tiene misiones todavía: empieza una nueva.
Add at least one mission.|Añade al menos una misión.
Choose a day to delete.|Elige el día a borrar.
Could not connect to the API. Check that the published backend is running and permits access from this domain.|No se pudo conectar con la API. Comprueba que el backend publicado esté activo y permita el acceso desde este dominio.
This request belongs to an earlier session.|La solicitud pertenece a una sesión anterior.
The session could not renew due to a temporary failure; another attempt will follow.|La sesión no se pudo renovar por un fallo temporal; volveré a intentarlo.
The API did not return a valid CSRF token.|La API no devolvió un token CSRF válido.
The API did not return a valid CSRF token. Check the published backend before reconnecting.|La API no devolvió un token CSRF válido. Comprueba el backend publicado antes de volver a conectar.
RPC verification is still unavailable. Your session remains active; choose Retry verification without signing again.|El RPC todavía no permite verificar el acceso. Tu sesión sigue activa; pulsa Reintentar verificación para comprobarla sin volver a firmar.
Connect the administrator wallet to enter.|Conecta la cartera de administrador para entrar.
New (24 h)|Nuevas (24 h)
New (7 days)|Nuevas (7 días)
Active (24 h)|Activos (24 h)
Total time played|Tiempo jugado total
Automatic retry|se reintenta sola
Chain up to date.|Cadena al día.
Check the server log|revisa el registro del servidor
No collection: My NFTs shows none.|Sin colección: el panel My NFTs dice que no hay ninguna.
My NFTs will no longer show the collection. Continue?|El panel My NFTs dejará de enseñar la colección. ¿Seguro?
Collection removed.|Colección quitada.
Collection saved.|Colección guardada.
The wallet changed. Connect the administrator account to enter again.|La cartera cambió. Conecta la cuenta administradora para volver a entrar.
The wallet lost its RPC connection. Your administrative session remains active.|La cartera perdió conexión con su RPC. Tu sesión administrativa sigue activa.
This wallet is NOT an administrator. Use an authorized wallet.|Esa cartera NO es administradora. Entra con una que esté autorizada.
Lift this suspension? The account will be able to enter immediately.|¿Levantar esta suspensión? La cuenta podrá entrar de inmediato.
This permanently deletes the report from the database. Continue?|Esto borra el reporte de la base de datos y no se puede deshacer. ¿Seguir?
Warning sent to the in-game mailbox|Advertencia enviada al buzón del juego
✅ passed|✅ pasó
❌ failed|❌ falló
⌛ expired|⌛ expiró
📨 sent|📨 enviado
There is no MetaMask wallet in this browser.|No se encuentra MetaMask en este navegador.
The contract address is invalid.|La dirección del contrato no es válida.
Other network (read only through RPC)|Otra red (solo lectura por RPC)
This wallet is neither owner nor admin of the contract. Change accounts in MetaMask and reconnect.|Esta cartera no es el owner ni un admin del contrato. Cambia de cuenta en MetaMask y vuelve a conectar.
Could not connect.|No se pudo conectar.
highest ID|id más alto
sum of all tables|suma de las tablas
none near the limit|ninguna cerca del límite
seal when finished (sealMigration)|sella al terminar (sealMigration)
Read error|error al leer
Not configured|sin configurar
Your wallet|tu cartera
(you)|(tú)
Finding the contract deployment block…|Buscando el bloque en el que se desplegó el contrato…
No activity|sin actividad
Continue?|¿Continuar?
This cannot be undone. Continue?|Esto no se puede deshacer. ¿Continuar?
Some fields are contract invoices. Saving sends real blockchain transactions. Continue?|Algunos campos son facturas del contrato. Guardar enviará transacciones reales a la blockchain. ¿Continuar?
Your account was reported for|Tu cuenta fue reportada por
automatic|automática
Farmer Joe|Granjero Joe
Guardian|Guardián
Treasury (2026-10-22)|Tesoro (2026-10-22)
Treasury & incentives|Tesoro e incentivos
See the 1.5% fee treasury and tune the coin drops for free and VIP players.|Mira el tesoro de la comisión del 1,5 % y ajusta las monedas que sueltan los monstruos a los jugadores free y VIP.
Connect the wallet registered as an administrator.|Conecta la cartera registrada como administradora.
Economy|Economía
Every purchase and sale in the game shop and the P2P market pays a 1.5% fee into the treasury. The treasury pays it back as coins dropped by defeated monsters.|Cada compra y venta en la tienda del juego y en el mercado P2P paga una comisión del 1,5 % al tesoro. El tesoro la devuelve en monedas que sueltan los monstruos vencidos.
The circular-economy treasury: of the 5% fee on every purchase and sale in the game shop and the P2P market, 1.5% comes here, plus the coin exchange fees. It pays it back as coins dropped by defeated monsters. The other 3.5% goes to the game treasury (Economy & treasuries).|El tesoro de la economía circular: de la comisión del 5 % de cada compra y venta en la tienda del juego y en el mercado P2P, el 1,5 % llega aquí, más las comisiones de cambio de monedas. Lo devuelve en las monedas que sueltan los monstruos derrotados. El otro 3,5 % va al tesoro del juego (Economía y tesoros).
Automatic treasury policy|Política automática de los tesoros
Economy supervisor|Supervisor de la economía
Refresh supervisor|Actualizar supervisor
Two active treasuries. The game treasury also holds the protected reserve. Pending service refunds and reserved monster drops cannot be burned.|Dos tesoros activos. El tesoro del juego también guarda la reserva protegida. Los reembolsos de servicios pendientes y las monedas reservadas para los monstruos no se pueden quemar.
Fund monster rewards from game surplus|Pagar las recompensas de los monstruos con el excedente del juego
Transfer to circular treasury|Pasar al tesoro circular
Service payments awaiting confirmation or review|Pagos de servicios pendientes de confirmación o revisión
Verify the item delivery and chain history before approving a refund. A browser failure report alone is insufficient.|Comprueba la entrega del objeto y el historial en la cadena antes de aprobar un reembolso. Un informe de fallo del navegador no basta por sí solo.
Read the economy operations guide ↗|Leer la guía de operaciones de la economía ↗
Reserved for dropped coins|Reservado para las monedas que sueltan los monstruos
Deposited by admins|Depositado por administradores
Withdrawn|Retirado
Death payments|Pagos por muerte
Gold price in zkLTC|Precio del oro en zkLTC
Active money = players + circular treasury, including reserved drops. Total supply also includes the game treasury. Monetary inflation measures active-money growth; destroyed items are shown separately and do not remove coins. Shop, death, smelting and crafting prices follow the daily index.|Dinero activo = jugadores + tesoro circular, incluidas las monedas reservadas. La oferta total incluye además el tesoro del juego. La inflación monetaria mide el crecimiento del dinero activo; los objetos destruidos se muestran aparte y no quitan monedas. Los precios de la tienda, de la muerte, de la fundición y del crafteo siguen el índice diario.
Deaths → game treasury|Muertes → tesoro del juego
Effect of item destruction on monetary inflation (disabled)|Efecto de la destrucción de objetos en la inflación monetaria (desactivado)
Item destruction does not destroy coins|Destruir objetos no destruye monedas
Death (paid to the game treasury)|Muerte (se paga al tesoro del juego)
Treasury coin burns and the reported value of destroyed items, by source. Unclaimed monster coins return to the circular treasury after five minutes; they are not burned.|Monedas quemadas de los tesoros y valor declarado de los objetos destruidos, por origen. Las monedas de monstruos que nadie recoge vuelven al tesoro circular a los cinco minutos; no se queman.
Legacy reserve merged exactly once. Original collection retained for audit.|La reserva antigua se fusionó una sola vez. La colección original se conserva para auditoría.
Current relayer wallet only; prior rotated wallets are included in contract totals but cannot be claimed as sponsored by this current address.|Solo la cartera actual del relayer; las carteras anteriores (rotadas) cuentan en los totales del contrato, pero no se pueden atribuir como patrocinadas por esta dirección.
name, username, wallet or Discord|nombre, usuario, cartera o Discord
Previous page|Página anterior
Next page|Página siguiente
Treasury balance|Saldo del tesoro
bronze|bronce
gold|oro
silver|plata
Bronze|Bronce
Incentives on|Incentivos encendidos
Incentives off|Incentivos apagados
Incentives active|Incentivos activos
Automatic mode|Modo automático
Manual mode|Modo manual
Fee|Comisión
Money in and out, last 30 days|Entradas y salidas, últimos 30 días
Fees go up from the line, incentives paid to players go down. Amounts in bronze, days in UTC.|Las comisiones suben desde la línea y los incentivos pagados a los jugadores bajan. Importes en bronce, días en UTC.
Show table|Ver tabla
Show chart|Ver gráfico
Download CSV|Descargar CSV
Game shop fees|Comisiones de la tienda
P2P market fees|Comisiones del mercado P2P
Paid to free players|Pagado a jugadores free
Paid to VIP players|Pagado a jugadores VIP
Free and VIP players|Jugadores free y VIP
Players without a name never receive treasury coins.|Los jugadores sin nombre nunca reciben monedas del tesoro.
Paid out, all time|Pagado desde el inicio
Who can enter each map|Quién puede entrar a cada mapa
Players whose character level opens the map, out of all accounts.|Jugadores cuyo nivel de personaje abre el mapa, sobre el total de cuentas.
Players by level|Jugadores por nivel
Incentive control|Control de incentivos
Automatic mode adjusts the chance by VIP status, level and luck. Manual mode lets you set it yourself for free and VIP players.|El modo automático ajusta la probabilidad según VIP, nivel y suerte. El modo manual te deja fijarla tú para los jugadores free y VIP.
Base chance for free or VIP, plus level and a luck streak that grows with every monster without a prize.|Probabilidad base para free o VIP, más el nivel y una racha de suerte que crece con cada monstruo sin premio.
You decide the chance per monster for free and for VIP players.|Tú decides la probabilidad por monstruo para los jugadores free y para los VIP.
Free players · chance per monster (%)|Jugadores free · probabilidad por monstruo (%)
VIP players · chance per monster (%)|Jugadores VIP · probabilidad por monstruo (%)
Also add the level and luck bonuses|Sumar también los bonos de nivel y de suerte
Base chance · free (%)|Probabilidad base · free (%)
Base chance · VIP (%)|Probabilidad base · VIP (%)
Bonus per character level (%)|Bono por nivel del personaje (%)
Level where the bonus stops|Nivel en el que el bono deja de crecer
Luck · bonus per monster without a prize (%)|Suerte · bono por cada monstruo sin premio (%)
Luck · maximum bonus (%)|Suerte · bono máximo (%)
Payout size|Tamaño del pago
Share of the treasury per payout (%)|Parte del tesoro por pago (%)
Before the toughness, VIP, level and boss multipliers.|Antes de los multiplicadores de dureza, VIP, nivel y jefe.
VIP payout multiplier (×)|Multiplicador del pago VIP (×)
Minimum payout (bronze)|Pago mínimo (bronce)
Smaller prizes are not dropped.|Los premios menores no se sueltan.
Maximum payout (bronze)|Pago máximo (bronce)
Prizes per player per day|Premios por jugador y día
What a player gets per monster|Lo que gana un jugador por monstruo
Preview of unsaved changes|Vista previa de cambios sin guardar
Bosses double the chance and pay 2.5×. The chance per monster never goes above 75%.|Los jefes duplican la probabilidad y pagan 2,5×. La probabilidad por monstruo nunca pasa del 75 %.
Payouts shown for a monster of average toughness and average luck.|Pagos calculados para un monstruo de dureza media y suerte media.
Restore defaults|Restaurar valores por defecto
Deposit or withdraw|Ingresar o retirar
Adds coins to the treasury or takes them out. Every adjustment is recorded with its reason and your wallet.|Mete monedas en el tesoro o las saca. Cada ajuste queda registrado con su motivo y tu cartera.
Deposit into the treasury|Ingresar al tesoro
Withdraw from the treasury|Retirar del tesoro
Coin|Moneda
Apply adjustment|Aplicar ajuste
Top receivers, last 30 days|Quién más cobró, últimos 30 días
Players who picked up the most treasury coins.|Jugadores que más monedas del tesoro recogieron.
Latest movements|Últimos movimientos
The last 30 entries: fees in, prizes out and admin adjustments.|Las últimas 30 entradas: comisiones que entran, premios que salen y ajustes de administración.
At least 3 characters|Al menos 3 caracteres
The server answered without treasury data.|El servidor respondió sin datos del tesoro.
This game server does not have the treasury yet. Deploy the latest backend and refresh.|Este servidor del juego aún no tiene el tesoro. Despliega el backend más reciente y actualiza.
Fees · 30 days|Comisiones · 30 días
Paid out · 30 days|Pagado · 30 días
Prizes|Premios
prizes|premios
Reserved in drops|Reservado en montones
Dropped but not picked up yet|Soltado pero aún sin recoger
Income, all time|Ingresos desde el inicio
Admin deposits|Ingresos de administración
Withdrawn by admins|Retirado por administración
Expired drops returned|Montones caducados devueltos
No fees or prizes in the last 30 days yet.|Aún no hay comisiones ni premios en los últimos 30 días.
Fees|Comisiones
Paid out|Pagado
Day|Día
Net|Neto
no data yet|aún sin datos
Free accounts|Cuentas free
VIP accounts|Cuentas VIP
With a name|Con nombre
Without a name (no incentives)|Sin nombre (sin incentivos)
VIP active in 24 hours|VIP activos en 24 horas
The Mine|La Mina
The Wild Lands|Las Tierras Salvajes
The Desert|El Desierto
The Cemetery|El Cementerio
The Frost Tundra|La Tundra Helada
Opens at level|Se abre en el nivel
Group|Grupo
Nobody has picked up treasury coins in the last 30 days.|Nadie ha recogido monedas del tesoro en los últimos 30 días.
P2P fee|Comisión P2P
Shop fee|Comisión de tienda
Prize|Premio
Admin deposit|Ingreso de administración
Admin withdrawal|Retiro de administración
Purchase|Compra
Sale|Venta
P2P sale|Venta P2P
Monster|Monstruo
No movements yet.|Aún no hay movimientos.
Check the highlighted fields.|Revisa los campos marcados.
Treasury too low|Tesoro insuficiente
Free · full luck|Free · suerte al máximo
VIP · full luck|VIP · suerte al máximo
Free payout|Pago free
VIP payout|Pago VIP
Incentives are off: monsters drop no treasury coins until you turn them on and save.|Los incentivos están apagados: los monstruos no sueltan monedas del tesoro hasta que los enciendas y guardes.
Turn off treasury incentives? Monsters will stop dropping treasury coins.|¿Apagar los incentivos del tesoro? Los monstruos dejarán de soltar monedas del tesoro.
Saving…|Guardando…
Could not save.|No se pudo guardar.
Write a whole amount of at least 1.|Escribe una cantidad entera de al menos 1.
That amount is too large.|Esa cantidad es demasiado grande.
Write a reason of at least 3 characters.|Escribe un motivo de al menos 3 caracteres.
The treasury does not have that much.|El tesoro no tiene tanto.
Use all that can be burned|Usar todo lo que se puede quemar
protected:|protegido:
can burn now:|se puede quemar ahora:
Nothing can be burned: the whole balance is the protected reserve (and payments held for services).|No se puede quemar nada: todo el saldo es la reserva protegida (y los pagos retenidos para servicios).
Less than one coin of this kind is above the protected reserve: choose Silver or Bronze.|Por encima de la reserva protegida no llega a una moneda de esta clase: elige Plata o Bronce.
At most|Como mucho
Game treasury funds are already out of circulation: burning them lowers the total supply, not the money players hold.|Lo del tesoro del juego ya está fuera de circulación: quemarlo baja la oferta total, no el dinero de los jugadores.
can be burned: the protected reserve stays.|se pueden quemar: la reserva protegida se queda.
Adjustment saved.|Ajuste guardado.
Defaults loaded. Save to apply them.|Valores por defecto cargados. Guarda para aplicarlos.
Blockchain · Contract v4|Blockchain · Contrato v4
Contract v4 console|Consola del contrato v4
Roles, tables, players, counters, NFT, batches, migration and the treasury, read and signed from your wallet.|Roles, tablas, jugadores, contadores, NFT, lotes, migración y el tesoro, leídos y firmados desde tu cartera.
Wallet not connected|Cartera sin conectar
Wrong network|Red equivocada
Not available|Sin cartera
Switch network|Cambiar de red
Contract|Contrato
Server contract|Contrato del servidor
Custom address|Otra dirección
Use this contract|Usar este contrato
Roles & ownership|Roles y propiedad
Tables|Tablas
Transactions & batches|Transacciones y lotes
Deploy|Desplegar
Pause contract|Pausar contrato
Resume contract|Reanudar contrato
Turn usage counter on|Encender el contador de usos
Turn usage counter off|Apagar el contador de usos
Turn the usage counter on|Encender el contador de usos
Turn the usage counter off|Apagar el contador de usos
Pausing stops every write (create, spend, transfer, slots, NFT). Reading and treasury withdrawals keep working. A guardian can pause but only an admin can resume.|La pausa detiene toda escritura (crear, gastar, transferir, casillas, NFT). Leer y los retiros del tesoro siguen funcionando. Un guardián puede pausar, pero solo un administrador puede reanudar.
Accounts with a role|Cuentas con rol
Admin = 1 · Operator = 2 · Guardian = 4. The game relayer only needs|Administrador = 1 · Operador = 2 · Guardián = 4. El relayer del juego solo necesita
Operator|Operador
: it plays (create, spend, transfer, slots, batches) and may create tables or raise limits, but cannot lower them or change flags.|: juega (crear, gastar, transferir, casillas, lotes) y puede crear tablas o subir límites, pero no bajarlos ni cambiar las señales.
Give or change roles|Dar o cambiar roles
Save roles|Guardar roles
Ownership|Propiedad
New owner|Nuevo dueño
Start ownership transfer|Iniciar el traspaso de propiedad
Start ownership transfer to|Iniciar el traspaso de propiedad a
Accept ownership|Aceptar la propiedad
Renounce my roles|Renunciar a mis roles
Ownership moves in two steps (the new owner must accept) and can never be renounced, so the contract is never left without an owner.|La propiedad cambia en dos pasos (el nuevo dueño debe aceptarla) y nunca se puede renunciar, así el contrato nunca se queda sin dueño.
Search tables|Buscar tablas
New table|Nueva tabla
In circulation / limit|En circulación / límite
Minted|Acuñado
Per player|Por jugador
Updated|Actualizada
Player wallet|Cartera del jugador
Look up|Consultar
Transaction counter|Contador de transacciones
Turn on|Encender
Turn off|Apagar
Counter on|Contador encendido
Counter off|Contador apagado
When it is on, every write adds one to its use (create, spend, transfer, slots, NFT…) inside the contract. A batch counts as one transaction. It costs a little gas per operation, so it starts off.|Encendido, cada escritura suma uno a su uso (crear, gastar, transferir, casillas, NFT…) dentro del contrato. Un lote cuenta como una transacción. Cuesta un poco de gas por operación, por eso empieza apagado.
Use this treasury|Usar este tesoro
Transactions|Transacciones
Last block|Último bloque
Add counts made outside the contract|Sumar recuentos hechos fuera del contrato
Use (tag)|Uso (etiqueta)
Batch builder|Constructor de lotes
Several operations in ONE transaction (one fee). Atomic: all or nothing. With an operation id the batch can be retried safely: it is applied only once.|Varias operaciones en UNA transacción (una sola comisión). Atómico: todo o nada. Con un id de operación el lote se puede reintentar sin miedo: se aplica una sola vez.
Add call|Añadir llamada
Atomic|Atómico
Yes: all or nothing|Sí: todo o nada
No: failed calls are skipped|No: las llamadas que fallen se saltan
Operation id|Id de operación
New id|Nuevo id
Simulate|Simular
Sign and send batch|Firmar y enviar el lote
Was this id applied?|¿Se aplicó este id?
Name and symbol|Nombre y símbolo
Metadata URI|URI de metadatos
Make a table NFT|Convertir una tabla en NFT
NFT tables|Tablas NFT
Look up a token|Buscar un token
Token id (= invoice id)|Id del token (= id de la factura)
Sale price (for royalty)|Precio de venta (para el royalty)
Export (for a v5 or a backup)|Exportar (para una v5 o una copia)
Reads everything page by page and downloads one JSON file: tables with flags and caps, active invoices with their slot, counters, accounts, the NFT collection, frozen players and roles.|Lee todo página a página y descarga un archivo JSON: tablas con señales y topes, facturas activas con su casilla, contadores, cuentas, la colección NFT, los jugadores congelados y los roles.
Export everything|Exportar todo
Only one player|Solo un jugador
Export player|Exportar jugador
Import a JSON file|Importar un archivo JSON
Into THIS contract, by the owner and before sealing. Invoices that already exist are skipped, so it can be resumed.|En ESTE contrato, por el dueño y antes de sellar. Las facturas que ya existen se saltan, así que se puede retomar.
Export file|Archivo exportado
Invoices per transaction|Facturas por transacción
Import|Importar
From the v2 / v3 contract|Desde el contrato v2 / v3
Without scripts: the v4 reads the old contract and copies each invoice with its table (limits, burned, minted). Repeating is safe.|Sin scripts: la v4 lee el contrato viejo y copia cada factura con su tabla (límites, quemado, acuñado). Repetir es seguro.
Old contract|Contrato viejo
1 · Set as source (reserves its ids)|1 · Fijar como origen (reserva sus ids)
From id|Desde el id
Ids per transaction|Ids por transacción
2 · Import all invoices|2 · Importar todas las facturas
Or only one player|O solo un jugador
Import player|Importar jugador
Seal|Sellar
After sealing, nothing can be imported again. Do it only when the numbers match.|Después de sellar no se puede volver a importar nada. Hazlo solo cuando las cifras cuadren.
Seal migration|Sellar la migración
Stop|Parar
Treasury v4 address|Dirección del tesoro v4
Pause treasury|Pausar el tesoro
Resume treasury|Reanudar el tesoro
Partners|Socios
Partner|Socio
Share|Parte
Label|Etiqueta
Since|Socio desde
Share %|Parte %
Add or change|Añadir o cambiar
Revenue|Ingresos
Deposit and split|Depositar y repartir
Split from free balance|Repartir del saldo libre
What is owed|Lo adeudado
Withdraw mine|Retirar lo mío
Multisend|Envío múltiple
One line per payment:|Una línea por pago:
. Up to 200 per transaction. A wallet that rejects the payment does not stop the others: it is kept for it to withdraw.|. Hasta 200 por transacción. Una cartera que rechaza el pago no frena a las demás: se le guarda para que lo retire.
Payments|Pagos
Token (empty = native coin)|Token (vacío = moneda nativa)
Pay with|Pagar con
My wallet (sent now)|Mi cartera (se envía ahora)
Treasury free balance|Saldo libre del tesoro
Sweep free balance|Barrer el saldo libre
Sweep|Barrer
Send to|Enviar a
Only the free balance (what is not owed to partners or to failed payments) can ever be swept.|Solo se puede barrer el saldo libre (lo que no se debe a socios ni a pagos fallidos).
Deploy the v4 contracts|Desplegar los contratos v4
Three transactions from your wallet, in this order. The game server keeps using its contract until you change it in|Tres transacciones desde tu cartera, en este orden. El servidor del juego sigue usando su contrato hasta que lo cambies en
Owner of the new contracts|Dueño de los contratos nuevos
1 · Deploy the extension|1 · Desplegar la extensión
2 · Deploy the items contract|2 · Desplegar el contrato de objetos
3 · Deploy the treasury (optional)|3 · Desplegar el tesoro (opcional)
Game relayer|Relayer del juego
4 · Give it the Operator role|4 · Darle el rol de Operador
Use the new contracts in this console|Usar los contratos nuevos en esta consola
Transactions sent from this console|Transacciones enviadas desde esta consola
Clear list|Vaciar la lista
Kept only in this browser. A transaction already sent is never sent twice: if the page closes while waiting, look it up here.|Se guarda solo en este navegador. Una transacción ya enviada nunca se envía dos veces: si la página se cierra mientras espera, búscala aquí.
Review before signing|Revisa antes de firmar
Sign and send|Firmar y enviar
Contract v4|Contrato v4
Continue|Continuar
Contract in use|Contrato en uso
Console sections|Secciones de la consola
wood, gold…|madera, oro…
Invalid address|Dirección no válida
Write a whole number|Escribe un número entero
Number out of range|Número fuera de rango
Write an amount like 1.5|Escribe una cantidad como 1.5
The amount must be greater than zero|La cantidad debe ser mayor que cero
This field is required|Este campo es obligatorio
Too long|Demasiado largo
At most 31 characters|Como mucho 31 caracteres
Unknown error|Error desconocido
You rejected it in the wallet.|Lo rechazaste en la cartera.
Arithmetic or internal error|Error aritmético o interno
Call|Llamada
of the batch failed|del lote falló
No wallet detected. Install MetaMask or open this page from the control center.|No se detecta ninguna cartera. Instala MetaMask o abre esta página desde el centro de control.
Switch to|Cambiar a
The wallet is on chain|La cartera está en la cadena
the game uses|el juego usa
Connect the wallet to read and sign.|Conecta la cartera para leer y firmar.
The wallet or the contract changed. Review it again.|La cartera o el contrato cambiaron. Revísalo otra vez.
The wallet account changed.|La cuenta de la cartera cambió.
The wallet network changed.|La red de la cartera cambió.
To confirm, type|Para confirmar, escribe
SEAL|SELLAR
RETIRE|RETIRAR
TRANSFER|TRASPASAR
RENOUNCE|RENUNCIAR
SWEEP|BARRER
Connect the wallet first.|Primero conecta la cartera.
Load a v4 contract first.|Primero carga un contrato v4.
Load the treasury first.|Primero carga el tesoro.
The transaction was cancelled or replaced in the wallet.|La transacción se canceló o se reemplazó en la cartera.
The transaction reverted.|La transacción se revirtió.
Another transaction is in progress.|Hay otra transacción en curso.
Load a contract first.|Primero carga un contrato.
The simulation failed, nothing was sent|La simulación falló, no se envió nada
The gas estimate failed|Falló el cálculo del gas
Transaction sent|Transacción enviada
waiting for the receipt…|esperando el recibo…
Confirmed in block|Confirmada en el bloque
Nothing to send.|No hay nada que enviar.
Stopped by you at step|Parado por ti en el paso
Stopped at step|Parado en el paso
done|hechas
All transactions confirmed|Todas las transacciones confirmadas
Needs the role|Necesita el rol
Write a valid contract address.|Escribe una dirección de contrato válida.
There is no contract at this address on this network.|No hay ningún contrato en esta dirección en esta red.
This contract is version|Este contrato es la versión
The v4 console needs a v4 contract: deploy one and migrate from this one (Migration tab).|La consola v4 necesita un contrato v4: despliega uno y migra desde este (pestaña Migración).
contrato-v4-abi.js did not load.|contrato-v4-abi.js no cargó.
contrato-v4-codigo.js did not load.|contrato-v4-codigo.js no cargó.
ethers did not load (vendor/ethers.umd.min.js).|ethers no cargó (vendor/ethers.umd.min.js).
extension|extensión
Extension|Extensión
pending|pendiente
from|desde
Only the owner, no other roles yet.|Solo el dueño; aún no hay otros roles.
Pending owner|Dueño pendiente
none|ninguno
Roles of|Roles de
tables|tablas
units|unidades
Limits|Límites
Configure|Configurar
Retire|Dar de baja
Retire table|Dar de baja la tabla
Retired|De baja
No tables.|No hay tablas.
Limits of|Límites de
Create table|Crear tabla
Change limits of|Cambiar los límites de
Count as account|Contar como cuenta
Counted as account|Contado como cuenta
Not counted as account|No contado como cuenta
Export player JSON|Exportar JSON del jugador
No active invoices.|No hay facturas activas.
Nothing counted yet. Turn the counter on.|Aún no hay nada contado. Enciende el contador.
Function|Función
Arguments (JSON list)|Argumentos (lista JSON)
Remove call|Quitar llamada
Add at least one call.|Añade al menos una llamada.
At most 200 calls per batch.|Como mucho 200 llamadas por lote.
the arguments must be a JSON list|los argumentos deben ser una lista JSON
The operation id must be 0x + 64 hex characters (or empty).|El id de operación debe ser 0x + 64 caracteres hexadecimales (o vacío).
Simulation finished: nothing was sent.|Simulación terminada: no se envió nada.
Batch of|Lote de
calls|llamadas
call|llamada
table|tabla
invoice|factura
account|cuenta
frozen player|jugador congelado
player with activity|jugador con actividad
use|uso
Deployed. From the owner wallet, give the relayer the Operator role and turn on the counters (Roles & ownership, Transactions & batches).|Desplegado. Desde la cartera del dueño, da al relayer el rol de operador y enciende los contadores (Roles y propiedad, Transacciones y lotes).
To do|Por hacer
Your wallet signs and pays every step. The game server keeps using its current contract until the backend is changed with the data shown at the end.|Tu cartera firma y paga cada paso. El servidor del juego sigue con su contrato actual hasta que se cambie el backend con los datos que salen al final.
Read from the game server.|Leído del servidor del juego.
Automatic deployment|Despliegue automático
One review, then the wallet asks you to sign each step in turn. If a step fails or the page closes, press the button again: what is already done is not repeated.|Una sola revisión; luego la cartera te pide firmar cada paso por orden. Si un paso falla o se cierra la página, vuelve a pulsar el botón: lo que ya está hecho no se repite.
Usage counters on|Contadores de uso encendidos
Record of each transaction with its real player|Registro de cada transacción con su jugador real
The record costs about 23,000 gas more per transaction. Both can be turned off later in Transactions & batches.|El registro cuesta unos 23 000 de gas más por transacción. Los dos se pueden apagar luego en Transacciones y lotes.
Deploy everything|Desplegar todo
Start a new deployment|Empezar un despliegue nuevo
Data for the backend|Datos para el backend
Copy it and paste it in the chat with Claude to update the server. It has no secrets: only public addresses and numbers.|Cópialo y pégalo en el chat con Claude para actualizar el servidor. No lleva secretos: solo direcciones públicas y números.
Copy the data|Copiar los datos
Download as JSON|Descargar en JSON
Download the ABIs|Descargar los ABI
Before the game uses the new contract:|Antes de que el juego use el contrato nuevo:
Migration: import the tables and invoices of the current contract, check the totals and seal.|Migración: importa las tablas y las facturas del contrato actual, comprueba los totales y sella.
Paste the data in the chat: the server gets the new address, ABI and .env.|Pega los datos en el chat: el servidor recibe la dirección nueva, el ABI y el .env.
Change the items contract in Network & RPC of the control center (it wins over the .env) and restart the server.|Cambia el contrato de objetos en Red y RPC del centro de control (manda sobre el .env) y reinicia el servidor.
Step by step|Paso a paso
4 · Give the relayer the Operator role|4 · Dar al relayer el rol de operador
Deploy everything on|Desplegar todo en
Already done|Ya estaba hecho
Skipped|Omitido
Did not finish|No terminó
Turn on the usage counters|Encender los contadores de uso
Turn on the record of each transaction|Encender el registro de cada transacción
Switch the wallet to|Cambia la cartera a
and press the button again.|y vuelve a pulsar el botón.
Network switched. Press the button again to deploy.|Red cambiada. Vuelve a pulsar el botón para desplegar.
Everything is already deployed and configured on this network.|Todo está ya desplegado y configurado en esta red.
This creates NEW contracts. The game keeps using its current one until the backend is changed.|Esto crea contratos NUEVOS. El juego sigue con el actual hasta que se cambie el backend.
The owner is another wallet: the relayer role and the counters have to be signed from it.|El dueño es otra cartera: el rol del relayer y los contadores hay que firmarlos desde ella.
The wallet balance may not be enough for everything.|Puede que el saldo de la cartera no alcance para todo.
This network is not a test network.|Esta red no es de pruebas.
To deploy|Por desplegar
Already deployed|Ya desplegado
Then|Después
Estimated gas|Gas estimado
Estimated cost|Coste estimado
Wallet balance|Saldo de la cartera
DEPLOY|DESPLEGAR
only the owner can sign it|solo puede firmarlo el dueño
Stopped|Parado
Press the button again to continue from there.|Vuelve a pulsar el botón para seguir desde ahí.
Deployment finished. The console now uses the new contracts. Copy the data for the backend below.|Despliegue terminado. La consola ya usa los contratos nuevos. Copia abajo los datos para el backend.
The console forgets these addresses; nothing changes on the chain. The next deployment creates new contracts.|La consola olvida estas direcciones; en la cadena no cambia nada. El próximo despliegue crea contratos nuevos.
Forget them|Olvidarlas
v4 contracts · data for the backend|contratos v4 · datos para el backend
chain|cadena
No secrets: only public addresses and numbers.|Sin secretos: solo direcciones públicas y números.
Copied. Paste it in the chat with Claude.|Copiado. Pégalo en el chat con Claude.
The browser did not let the page copy. The text is selected: press Ctrl+C.|El navegador no dejó copiar a la página. El texto está seleccionado: pulsa Ctrl+C.
The relayer already has the Operator role.|El relayer ya tiene el rol de operador.
Failed calls|Llamadas fallidas
Batch applied|Lote aplicado
failed|fallidas
Write an operation id.|Escribe un id de operación.
Applied in block|Aplicado en el bloque
by your wallet|por tu cartera
Never applied by your wallet.|Tu cartera nunca lo aplicó.
Write the use (tag).|Escribe el uso (etiqueta).
Add counts to|Sumar recuentos a
Standards|Estándares
Default royalty|Royalty por defecto
No NFT tables yet.|Aún no hay tablas NFT.
Approved|Aprobado
Royalty for that price|Royalty para ese precio
Collection name and symbol|Nombre y símbolo de la colección
Percent between 0 and 100|Porcentaje entre 0 y 100
Choose a table.|Elige una tabla.
The table must be empty.|La tabla debe estar vacía.
No empty table to convert. Create a new table first (Tables tab).|No hay ninguna tabla vacía que convertir. Crea antes una tabla nueva (pestaña Tablas).
Reading the NFT collection and the frozen players…|Leyendo la colección NFT y los jugadores congelados…
frozen players|jugadores congelados
NFT collection|colección NFT
NFT collection and frozen players|colección NFT y jugadores congelados
not copied: give them again in Roles and ownership|no se copian: vuelve a darlos en Roles y propiedad
Per invoice = 1 for|Por factura = 1 para
Old contract (source)|Contrato viejo (origen)
Invoices ever|Facturas históricas
Reading tables…|Leyendo tablas…
Export stopped.|Exportación parada.
Reading invoices|Leyendo facturas
Done|Hecho
the contract was not paused: for an exact snapshot, pause it first.|el contrato no estaba en pausa: para una foto exacta, páusalo antes.
It is not a v4 export file.|No es un archivo de exportación v4.
The file is incomplete.|El archivo está incompleto.
counters|contadores
reserve ids|reservar ids
uses|usos
The file is too big.|El archivo es demasiado grande.
File from chain|Archivo de la cadena
contract|contrato
block|bloque
Import into this contract|Importar en este contrato
Old contract as source|Contrato viejo como origen
First set the old contract as source (step 1).|Primero fija el contrato viejo como origen (paso 1).
Import from the old contract|Importar desde el contrato viejo
Import player from the old contract|Importar jugador desde el contrato viejo
That address is not a v4 treasury.|Esa dirección no es un tesoro v4.
Free balance|Saldo libre
Owed (to withdraw)|Adeudado (por retirar)
Sent in total|Enviado en total
Shares assigned|Partes asignadas
Remove partner|Quitar socio
No partners yet.|Aún no hay socios.
Share between 0.01 and 100 %|Parte entre 0,01 y 100 %
Write at least one payment.|Escribe al menos un pago.
At most 200 payments per transaction.|Como mucho 200 pagos por transacción.
Line|Línea
repeated address|dirección repetida
payments|pagos
Pay from the free balance|Pagar con el saldo libre
Allow the treasury to take|Permitir que el tesoro tome
payments were rejected by the receiver and are kept for it to withdraw.|pagos los rechazó el receptor y se le guardan para que los retire.
to withdraw|por retirar
partner|socio
Compiler|Compilador
Source (sha-256)|Fuente (sha-256)
Network|Red
The ABI and the bytecode come from different builds. Copy both files from build/ again.|El ABI y el bytecode vienen de compilaciones distintas. Copia otra vez los dos archivos desde build/.
Deploy the extension|Desplegar la extensión
Deploy the items contract|Desplegar el contrato de objetos
Deploy the treasury|Desplegar el tesoro
The deployment reverted.|El despliegue se revirtió.
Operator role for the relayer|Rol de operador para el relayer
No transactions from this console yet.|Aún no hay transacciones desde esta consola.
That account is already the owner.|Esa cuenta ya es la dueña.
Treasury roles|Roles del tesoro
Deposit and split among partners|Depositar y repartir entre los socios
Split the free balance among partners|Repartir el saldo libre entre los socios
Withdraw what is owed to me|Retirar lo que se me debe
No role|Sin rol
On|Encendido
Off|Apagado
Rejected by the chain|Rechazada por la cadena
Connected wallet|Cartera conectada
Frozen|Congelado
Not frozen|No congelado
Freeze player|Congelar jugador
Unfreeze player|Descongelar jugador
Transactions counted|Transacciones contadas
Operations counted|Operaciones contadas
Uses counted|Usos contados
NFT tokens|Tokens NFT
Last slot sequence|Última secuencia de casillas
Multisends|Envíos múltiples
Failed (credited)|Fallidos (acreditados)
Usage counter|Contador de usos
Sign them one by one|Firmarlas una a una
Table name|Nombre de la tabla
Total limit (all players)|Límite total (todos los jugadores)
Limit per invoice|Límite por factura
An operator can create tables and raise limits; lowering them or reactivating a retired table needs an admin.|Un operador puede crear tablas y subir límites; bajarlos o reactivar una tabla dada de baja necesita un administrador.
Maximum invoices per player (0 = no cap)|Máximo de facturas por jugador (0 = sin tope)
Maximum quantity per player (0 = no cap)|Cantidad máxima por jugador (0 = sin tope)
Maximum invoices per player|Máximo de facturas por jugador
Maximum quantity per player|Cantidad máxima por jugador
NFT only while the table is empty, with 1 per invoice. Player transfer lets owners move their NFT; Soulbound forbids any transfer to another account.|NFT solo mientras la tabla está vacía, con 1 por factura. «Transferencia del jugador» deja a los dueños mover su NFT; «Ligado al jugador» prohíbe cualquier traspaso a otra cuenta.
Nothing new can be created in this table. What players have can still be spent. Reactivating it needs an admin (Limits).|No se podrá crear nada nuevo en esta tabla. Lo que tienen los jugadores se puede seguir gastando. Reactivarla necesita un administrador (Límites).
Applies to|Se aplica a
Token URI = the table URI + id; a table without its own URI uses the base URI + id.|URI del token = la URI de la tabla + id; una tabla sin URI propia usa la URI base + id.
Base URI|URI base
Record of each transaction|Registro de cada transacción
With the record on, every counted transaction also stores in the contract who it was for: the real player, even when the game relayer signs it (one storage word, about 23,000 gas more per transaction). Each player's totals are kept anyway while the counter is on.|Con el registro encendido, cada transacción contada guarda también en el contrato para quién fue: el jugador de verdad, aunque la firme el relayer del juego (una palabra de almacenamiento, unos 23 000 de gas más por transacción). Lo de cada jugador se cuenta igual mientras el contador esté encendido.
Latest transactions and their real player|Últimas transacciones y su jugador real
Newer|Más recientes
Older|Más antiguas
No.|Nº
Signed by|Firmó
Game (no player)|Juego (sin jugador)
Another account (relayer)|Otra cuenta (relayer)
The player|El propio jugador
Several players|Varios jugadores
counted without a record (record off, or added with logUsage)|contada sin registro (registro apagado, o sumada con logUsage)
No transactions counted yet.|Aún no hay transacciones contadas.
of|de
Record on|Registro encendido
Record off|Registro apagado
Turn the record on|Encender el registro
Turn the record off|Apagar el registro
On (counter off)|Encendido (contador apagado)
On behalf of (player, optional)|A nombre de (jugador, opcional)
Transactions as player|Transacciones como jugador
Operations as player|Operaciones como jugador
First block|Primer bloque
Show their transactions|Ver sus transacciones
Their transactions (the latest first)|Sus transacciones (las últimas primero)
No transactions in their name.|Ninguna transacción a su nombre.
Searching blocks|Buscando bloques
Find the transaction|Buscar la transacción
Not found in that block.|No está en ese bloque.
players with activity|jugadores con actividad
Reading what each player did…|Leyendo lo que hizo cada jugador…
Each counted transaction will store its real player in the contract: about 23,000 gas more per transaction. It only writes while the usage counter is on.|Cada transacción contada guardará en el contrato su jugador real: unos 23 000 de gas más por transacción. Solo escribe mientras el contador de usos esté encendido.
Percent (0 to 100, 2 decimals)|Porcentaje (0 a 100, 2 decimales)
ERC-2981: marketplaces read it; it is information, the contract does not charge it.|ERC-2981: los mercados lo leen; es información, el contrato no lo cobra.
Table (must be empty)|Tabla (debe estar vacía)
Players can transfer their tokens|Los jugadores pueden transferir sus tokens
Soulbound (never leaves the player)|Ligado al jugador (nunca sale de él)
Repeating is safe: invoices that already exist are skipped.|Repetir es seguro: las facturas que ya existen se saltan.
Its ids are reserved: new invoices here are born above them, so the two never collide.|Sus ids quedan reservados: las facturas nuevas de aquí nacen por encima, así que nunca chocan.
After sealing, nothing can ever be imported again into this contract (from a file or from the old contract).|Después de sellar, nunca más se podrá importar nada en este contrato (ni de un archivo ni del contrato viejo).
What was already credited to it stays for it to withdraw.|Lo que ya se le acreditó sigue ahí para que lo retire.
This creates a NEW contract. The game keeps using its current one until you change it in Network & RPC.|Esto crea un contrato NUEVO. El juego sigue usando el actual hasta que lo cambies en Red y RPC.
Every write stops (create, spend, transfer, slots, NFT) until an admin resumes it.|Se detiene toda escritura (crear, gastar, transferir, casillas, NFT) hasta que un administrador lo reanude.
The new owner must accept it from its own wallet. Until then you are still the owner.|El nuevo dueño debe aceptarlo desde su propia cartera. Hasta entonces sigues siendo el dueño.
Your wallet will lose its roles on this contract.|Tu cartera perderá sus roles en este contrato.
This account will lose all its roles.|Esta cuenta perderá todos sus roles.
An admin can change tables, freeze players and resume the contract.|Un administrador puede cambiar tablas, congelar jugadores y reanudar el contrato.
You are LOWERING a limit. Invoices above it stay, but nothing new above the new limit.|Estás BAJANDO un límite. Las facturas que lo superan se quedan, pero nada nuevo por encima del límite nuevo.
Nothing of this player can change (spend, transfer, slots, NFT) until you unfreeze it.|Nada de este jugador podrá cambiar (gastar, transferir, casillas, NFT) hasta que lo descongeles.
Deposits and payments stop. Withdrawals keep working.|Se detienen los depósitos y los pagos. Los retiros siguen funcionando.
Operator (multisend)|Operador (envío múltiple)
Guardian (pause)|Guardián (pausa)
Value sent|Valor enviado
Contents|Contenido
Origin|Procedencia
Invoices ever in the old contract|Facturas históricas del contrato viejo
Active invoices there|Facturas activas allí
Code size|Tamaño del código
Player transfer|Transferencia del jugador
No minting|Sin acuñar
Soulbound|Ligado al jugador
All tables (base URI)|Todas las tablas (URI base)
Whole collection|Toda la colección
Token id|Id del token
Items contract|Contrato de objetos
Manual ID|ID manual
Your wallet does not have the role needed for this.|Tu cartera no tiene el rol necesario para esto.
Only the owner can do this.|Solo el dueño puede hacer esto.
The contract is paused.|El contrato está en pausa.
That table does not exist or is retired.|Esa tabla no existe o está de baja.
It goes over the table limit.|Supera el límite de la tabla.
It goes over the per-invoice limit.|Supera el límite por factura.
There is not enough quantity.|No hay cantidad suficiente.
The migration is sealed: nothing more can be imported.|La migración está sellada: no se puede importar nada más.
That player is frozen.|Ese jugador está congelado.
It goes over the per-player cap of the table.|Supera el tope por jugador de la tabla.
The player already has the maximum number of invoices of that table.|El jugador ya tiene el máximo de facturas de esa tabla.
An NFT table must have 1 per invoice.|Una tabla NFT debe tener 1 por factura.
The NFT flag only changes while the table is empty.|La señal NFT solo cambia mientras la tabla está vacía.
That operation id was already applied. For a different batch, press «New id».|Ese id de operación ya se aplicó. Para un lote distinto, pulsa «Nuevo id».
For a different batch, press «New id».|Para un lote distinto, pulsa «Nuevo id».
The recorded contracts are not on this network any more. Deploy them again.|Los contratos apuntados ya no están en esta red. Vuelve a desplegarlos.
The invoice is no longer as expected; nothing was applied.|La factura ya no está como se esperaba; no se aplicó nada.
A batch cannot contain another batch.|Un lote no puede contener otro lote.
Too many items in one transaction (maximum 200).|Demasiados elementos en una transacción (máximo 200).
Ownership cannot be renounced.|No se puede renunciar a la propiedad.
Invalid roles.|Roles no válidos.
Invalid flags.|Señales no válidas.
That is not a v4 extension.|Eso no es una extensión v4.
The partner shares would add up to more than 100 %.|Las partes de los socios sumarían más del 100 %.
There are already 50 partners.|Ya hay 50 socios.
That account is not a partner.|Esa cuenta no es socia.
There is nothing to withdraw.|No hay nada que retirar.
The free balance is not enough.|El saldo libre no alcanza.
The amount sent must equal the sum of the payments.|Lo enviado debe ser igual a la suma de los pagos.
An address is empty.|Hay una dirección vacía.
An amount is zero.|Hay una cantidad en cero.
The lists have different lengths.|Las listas tienen largos distintos.
The limit cannot be zero.|El límite no puede ser cero.
The per-invoice limit cannot be zero.|El límite por factura no puede ser cero.
Royalty above 100 %.|Royalty por encima del 100 %.
That table is paused.|Esa tabla está en pausa.
That table does not mint anymore.|Esa tabla ya no acuña.
That table is soulbound.|Esa tabla está ligada al jugador.
Not the owner nor approved.|No es el dueño ni está aprobado.
The transfer failed.|La transferencia falló.
Roles and owners, pause, tables with caps and flags, players and their slots, the on-chain transaction counter (on or off), NFT, batches with an operation id, export and import for a v5, the treasury with partners and multisend, and deployment.|Roles y dueños, pausa, tablas con topes y señales, jugadores y sus casillas, el contador de transacciones en la cadena (encendido o apagado), NFT, lotes con id de operación, exportar e importar para una v5, el tesoro con socios y envío múltiple, y el despliegue.
`;
  const normalize = value => String(value).replace(/\s+/g, ' ').trim();
  const en = new Map(), es = new Map();
  (pairs+'\n'+supplements).trim().split('\n').forEach(line => {
    const at = line.indexOf('|'); if (at < 0) return;
    const a = normalize(line.slice(0,at)), b = normalize(line.slice(at+1));
    en.set(b,a); en.set(a,a); es.set(a,b); es.set(b,b);
  });
  const templates = [
    [/^Cargadas (\d+) misión\(es\) de (.+)\.$/,/^Loaded (\d+) mission\(s\) for (.+)\.$/,'Loaded $1 mission(s) for $2.','Cargadas $1 misión(es) de $2.'],
    [/^(\d+) misión\(es\)$/,/^(\d+) mission\(s\)$/,'$1 mission(s)','$1 misión(es)'],
    [/^(.+) · (\d+) misión\(es\)$/,/^(.+) · (\d+) mission\(s\)$/,'$1 · $2 mission(s)','$1 · $2 misión(es)'],
    [/^✅ Guardado: (\d+) misión\(es\) para (.+) el (.+)\.$/,/^✅ Saved: (\d+) mission\(s\) for (.+) on (.+)\.$/,'✅ Saved: $1 mission(s) for $2 on $3.','✅ Guardado: $1 misión(es) para $2 el $3.'],
    [/^Página (\d+) de (\d+)(.*)$/,/^Page (\d+) of (\d+)(.*)$/,'Page $1 of $2$3','Página $1 de $2$3'],
    [/^Página (\d+) \/ (\d+)$/,/^Page (\d+) \/ (\d+)$/,'Page $1 / $2','Página $1 / $2'],
    [/^(\d+) jugadores$/,/^(\d+) players$/,'$1 players','$1 jugadores'],
    [/^(\d+) seleccionados$/,/^(\d+) selected$/,'$1 selected','$1 seleccionados'],
    [/^(\d+) ENVÍOS$/,/^(\d+) DELIVERIES$/,'$1 DELIVERIES','$1 ENVÍOS'],
    [/^(\d+) imágenes seleccionadas$/,/^(\d+) images selected$/,'$1 images selected','$1 imágenes seleccionadas'],
    [/^Procesando (\d+) de (\d+)…$/,/^Processing (\d+) of (\d+)…$/,'Processing $1 of $2…','Procesando $1 de $2…'],
    [/^Revisar (\d+) envíos$/,/^Review (\d+) deliveries$/,'Review $1 deliveries','Revisar $1 envíos'],
    [/^Cambiar estado de (\d+) piezas$/,/^Change status of (\d+) pieces$/,'Change status of $1 pieces','Cambiar estado de $1 piezas'],
    [/^Aplicar royalties a (\d+) piezas$/,/^Apply royalties to (\d+) pieces$/,'Apply royalties to $1 pieces','Aplicar royalties a $1 piezas'],
    [/^No se pudo cargar: (.+)$/,/^Could not load: (.+)$/,'Could not load: $1','No se pudo cargar: $1'],
    [/^No se pudo guardar: (.+)$/,/^Could not save: (.+)$/,'Could not save: $1','No se pudo guardar: $1'],
    [/^No se pudo borrar: (.+)$/,/^Could not delete: (.+)$/,'Could not delete: $1','No se pudo borrar: $1'],
    [/^No se pudo entrar: (.+)$/,/^Could not sign in: (.+)$/,'Could not sign in: $1','No se pudo entrar: $1'],
    [/^No se pudo copiar: (.+)$/,/^Could not copy: (.+)$/,'Could not copy: $1','No se pudo copiar: $1'],
    [/^No se pudo completar: (.+)$/,/^Could not complete: (.+)$/,'Could not complete: $1','No se pudo completar: $1'],
    [/^Última edición: (.+)$/,/^Last edited: (.+)$/,'Last edited: $1','Última edición: $1'],
    [/^Última actualización · (.+)$/,/^Last updated · (.+)$/,'Last updated · $1','Última actualización · $1'],
    [/^Expediente · (.+)$/,/^Case file · (.+)$/,'Case file · $1','Expediente · $1'],
    [/^Sesión iniciada como (.+)$/,/^Signed in as (.+)$/,'Signed in as $1','Sesión iniciada como $1'],
    [/^hace (\d+) min$/,/^(\d+) min ago$/,'$1 min ago','hace $1 min'],
    [/^hace (\d+) h$/,/^(\d+) h ago$/,'$1 h ago','hace $1 h'],
    [/^hace (\d+) d$/,/^(\d+) d ago$/,'$1 d ago','hace $1 d'],
    [/^Vista previa de (.+) \((\d+) misiones\):$/,/^Preview for (.+) \((\d+) missions\):$/,'Preview for $1 ($2 missions):','Vista previa de $1 ($2 misiones):'],
    [/^¿Borrar las misiones de (.+) del (.+)\?$/,/^Delete the missions for (.+) on (.+)\?$/,'Delete the missions for $1 on $2?','¿Borrar las misiones de $1 del $2?'],
    [/^Hay (\d+) misión\(es\) sin ítem\.$/,/^(\d+) mission\(s\) have no requested item\.$/,'$1 mission(s) have no requested item.','Hay $1 misión(es) sin ítem.'],
    [/^Peso: (.+)$/,/^Weight: (.+)$/,'Weight: $1','Peso: $1'],
    [/^Eliminar TODOS los reportes de errores del cliente\? Esto no se puede deshacer\.$/,/^Delete ALL client error reports\? This cannot be undone\.$/,'Delete ALL client error reports? This cannot be undone.','Eliminar TODOS los reportes de errores del cliente? Esto no se puede deshacer.']
  ];
  const prefixes = [
    ['No se pudieron leer los días: ','Could not read saved days: '],['No se pudo cargar el historial: ','Could not load history: '],
    ['No se pudo comprobar el acceso: ','Could not verify access: '],['No se pudo comprobar la sesión: ','Could not verify the session: '],
    ['No se pudo verificar el acceso: ','Could not verify access: '],['No se pudieron cargar las suspensiones: ','Could not load suspensions: '],
    ['No se pudieron cargar los reportes: ','Could not load reports: '],['No se pudo leer el historial: ','Could not read history: '],
    ['No se pudo leer la actividad: ','Could not read activity: '],['No se pudo cambiar la hora: ','Could not change the time: '],
    ['No se pudo lanzar: ','Could not launch: '],['No se pudo encolar: ','Could not add to queue: '],['No se pudo quitar: ','Could not remove: '],
    ['No se pudo saltar: ','Could not skip: '],['No se pudo abrir: ','Could not open: '],['No se pudo eliminar: ','Could not delete: '],
    ['Entrada rechazada: ','Sign-in rejected: '],['Error cargando: ','Load error: '],['Cargando historial…','Loading history…'],
    ['No se pudo cargar el catálogo: ','Could not load the catalog: '],['No se pudieron cargar las reglas automáticas: ','Could not load the automatic rules: '],
    ['No se pudieron guardar las reglas: ','Could not save the rules: '],['No se pudo generar la vista previa: ','Could not build the preview: '],
    ['No se pudieron cargar las entregas: ','Could not load the deliveries: '],
    ['No se pudo cambiar: ','Could not change: ']
  ];
  function translate(value, language) {
    const original = String(value), text = normalize(original), dict = language === 'en' ? en : es;
    let result = dict.get(text);
    if (result === undefined) {
      const pieces = text.match(/^([^\p{L}\p{N}]+)(.+?)(\s*[↗↓›→])?$/u);
      if (pieces && dict.has(pieces[2])) result = pieces[1] + dict.get(pieces[2]) + (pieces[3] || '');
      const trailing = text.match(/^(.+?)\s*([↗↓›→])$/);
      if (result === undefined && trailing && dict.has(trailing[1])) result = dict.get(trailing[1]) + ' ' + trailing[2];
      const previous = text.match(/^([‹←])\s*(.+)$/);
      if (result === undefined && previous && dict.has(previous[2])) result = previous[1] + ' ' + dict.get(previous[2]);
    }
    if (result === undefined) for (const [spanish,english,toEn,toEs] of templates) {
      const pattern = language === 'en' ? spanish : english;
      if (pattern.test(text)) { result = text.replace(pattern,language === 'en' ? toEn:toEs); break; }
    }
    if (result === undefined) {
      const localizedLanguage = text.match(/^(.+?) — (en-US|en-PH|es-419|pt-BR|zh-CN|ko-KR)$/);
      if (localizedLanguage && dict.has(localizedLanguage[1])) result = dict.get(localizedLanguage[1])+' — '+localizedLanguage[2];
    }
    if (result === undefined) for (const [a,b] of prefixes) {
      const source = language === 'en' ? a:b, target = language === 'en' ? b:a;
      if (text.startsWith(source)) { result = target+text.slice(source.length); break; }
    }
    return result === undefined ? original : original.replace(/\S[\s\S]*\S|\S/, result);
  }
  root.GFAdminI18n = Object.freeze({ translate, normalize });
})(window);
