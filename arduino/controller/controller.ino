#include "SevSeg.h"

// Bibliothèque pour gérer l'afficheur 7 segments sans gérer chaque LED manuellement
SevSeg sevseg; 

// --- VARIABLES DE JEU ---
// Ces variables stockent les données reçues du serveur Node.js
int globalScore = 0;
int globalDeaths = 0;

// --- VARIABLES BOUTON (INPUT) ---
const int buttonPin = A0;    // Le bouton est branché sur A0
int buttonState = HIGH;      // État actuel (HIGH par défaut car on utilise INPUT_PULLUP)
int lastButtonState = HIGH;  // État précédent (pour détecter les changements)

// Variables pour l'anti-rebond (Debounce)
// Sert à éviter qu'un seul appui soit compté comme 10 clics à cause des vibrations mécaniques
unsigned long lastDebounceTime = 0;
unsigned long debounceDelay = 50; // On attend 50ms pour valider un appui stable

void setup() {
  // Communication Série
  // Vitesse réglée à 9600 bauds pour être synchro avec le serveur Node.js
  Serial.begin(9600); 
  // Timeout très court (2ms) pour éviter que l'Arduino bloque en attendant des données
  // Cela corrige le bug de luminosité inégale sur l'afficheur
  Serial.setTimeout(2);

  // Configuration du Bouton
  // INPUT_PULLUP active la résistance interne de l'Arduino.
  // Conséquence : Le bouton est HIGH au repos, et passe LOW quand on appuie (connecté au GND).
  pinMode(buttonPin, INPUT_PULLUP); 

  // Configuration de l'Afficheur 4 Digits
  byte numDigits = 4; 
  byte digitPins[] = {10, 11, 12, 13};            // Pins pour choisir quel chiffre s'allume
  byte segmentPins[] = {2, 3, 4, 5, 6, 7, 8, 9};  // Pins pour dessiner les segments (A-G + Point)
  bool resistorsOnSegments = false; 
  byte hardwareConfig = COMMON_CATHODE; // Type d'écran (Cathode commune)
  bool updateWithDelays = false; // False recommandé pour ne pas bloquer le code
  bool leadingZeros = true;      // Important : Affiche "05" au lieu de "5" pour garder l'alignement
  bool disableDecPoint = false; 

  // Initialisation de l'objet écran
  sevseg.begin(hardwareConfig, numDigits, digitPins, segmentPins, resistorsOnSegments,
  updateWithDelays, leadingZeros, disableDecPoint);
  
  sevseg.setBrightness(90); // Luminosité
  sevseg.setNumber(0); 
}

void loop() {
  // ---RAFRAÎCHISSEMENT DE L'ÉCRAN ---
  // Cette fonction doit être appelée en permanence pour créer l'illusion d'optique (persistance rétinienne)
  sevseg.refreshDisplay(); 

  // ---LOGIQUE DU BOUTON (JUMP) ---
  int reading = digitalRead(buttonPin);

  // Si on détecte un changement (bruit ou vrai appui), on reset le chrono
  if (reading != lastButtonState) {
    lastDebounceTime = millis();
  }

  // Si l'état est stable depuis 50ms (le signal ne rebondit plus)
  if ((millis() - lastDebounceTime) > debounceDelay) {
    
    // Si l'état a changé par rapport à ce qu'on avait mémorisé
    if (reading != buttonState) {
      buttonState = reading;

      // C'EST ICI QU'ON ENVOIE LE JUMP AU PC
      // On vérifie LOW car en INPUT_PULLUP, appuyer = connecter au GND (0V)
      if (buttonState == LOW) {
        Serial.println("JUMP"); 
      }
    }
  }
  
  // On sauvegarde la lecture pour la prochaine boucle
  lastButtonState = reading;


  // ---RÉCEPTION DES DONNÉES DU JEU (OUTPUT) ---
  // On écoute si le PC nous envoie des mises à jour (Score ou Morts)
  while (Serial.available()) {
    char c = (char)Serial.read();
    
    // Protocole défini avec le back : 'S' suivi du score (ex: S12)
    if (c == 'S') {
      int val = Serial.parseInt();
      // On limite à 99 car on n'a que 2 chiffres dédiés au score sur l'écran
      if (val > 99) val = 99; 
      globalScore = val;
    }
    
    // Protocole : 'D' suivi des morts (ex: D05)
    else if (c == 'D') {
      int val = Serial.parseInt();
      if (val > 99) val = 99;
      globalDeaths = val;
    }
  }

  // --- D. CALCUL ET AFFICHAGE FINAL ---
  // Astuce mathématique pour afficher 2 infos sur un seul écran :
  // Les milliers/centaines sont le Score, les dizaines/unités sont les Morts.
  // Score x, Morts y => x.y 
  int displayValue = (globalScore * 100) + globalDeaths;

  // Le '2' indique qu'on allume le point décimal à la position 2 (SS.DD) pour séparer visuellement
  sevseg.setNumber(displayValue, 2); 
}