const { SerialPort } = require("serialport");

const PORT = "/dev/pts/2";
const BAUD = 9600;

const port = new SerialPort({
    path: PORT,
    baudRate: BAUD
});

port.on("open", () => {
    console.log(`Arduino Simulator running on ${PORT}`);
    console.log("Sending JUMP every 2 seconds…");
});

setInterval(() => {
    port.write("JUMP\n");
    console.log("Sent: JUMP");
}, 2000);

