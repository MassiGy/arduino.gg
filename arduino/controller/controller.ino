#include "SevSeg.h"

// =======================================================================================
//                                   VARIABLES GLOBALES
// =======================================================================================

// Bibliothèque pour gérer l'afficheur 7 segments
SevSeg sevseg; 

// --- VARIABLES DE JEU (Reçues du PC) ---
int globalScore = 0;
int globalDeaths = 0;


// =======================================================================================
//                                   ------- BOUTON -------
// =======================================================================================
const int buttonPin = A0;    
int buttonState = HIGH;      
int lastButtonState = HIGH;  
unsigned long lastDebounceTime = 0;
unsigned long debounceDelay = 50; 


// =======================================================================================
//                               ------- CODEUR ROTATIF -------
// =======================================================================================
#define CLK A1
#define DT  A2

int encoderValue = 6; // Vitesse par défaut
int currentStateCLK;
int lastStateCLK;


// =======================================================================================
//                               ------- SETUP -------
// =======================================================================================
void setup() {
  // Communication Série (Vitesse 9600 pour stabilité)
  Serial.begin(9600); 
  Serial.setTimeout(2); // Timeout court pour ne pas bloquer l'affichage

  // ------------------ CONFIG BOUTON ------------------
  pinMode(buttonPin, INPUT_PULLUP); 

  // ------------------ CONFIG CODEUR ROTATIF ------------------
  pinMode(CLK, INPUT);
  pinMode(DT, INPUT);
  // Lecture de l'état initial du codeur
  lastStateCLK = digitalRead(CLK);

  // ------------------ CONFIG 4 DIGIT 7 SEGMENT ------------------
  byte numDigits = 4; 
  byte digitPins[] = {10, 11, 12, 13};            
  byte segmentPins[] = {2, 3, 4, 5, 6, 7, 8, 9};  
  bool resistorsOnSegments = false; 
  byte hardwareConfig = COMMON_CATHODE; 
  bool updateWithDelays = false; 
  bool leadingZeros = true;      
  bool disableDecPoint = false; 

  sevseg.begin(hardwareConfig, numDigits, digitPins, segmentPins, resistorsOnSegments,
  updateWithDelays, leadingZeros, disableDecPoint);
  
  sevseg.setBrightness(90); 
  sevseg.setNumber(0); 
}


// =======================================================================================
//                               ------- BOUCLE -------
// =======================================================================================
void loop() {
  
  // ---------------------------------------------------------
  // 1. REFRESH DISPLAY (Priorité Absolue)
  // ---------------------------------------------------------
  sevseg.refreshDisplay(); 


  // ---------------------------------------------------------
  // 2. LOGIQUE BOUTON (Jump)
  // ---------------------------------------------------------
  int reading = digitalRead(buttonPin);

  if (reading != lastButtonState) {
    lastDebounceTime = millis();
  }

  if ((millis() - lastDebounceTime) > debounceDelay) {
    if (reading != buttonState) {
      buttonState = reading;
      if (buttonState == LOW) {
        Serial.println("JUMP"); // Envoi de l'action de saut
      }
    }
  }
  lastButtonState = reading;


  // ---------------------------------------------------------
  // 3. LOGIQUE CODEUR ROTATIF (Vitesse)
  // ---------------------------------------------------------
  currentStateCLK = digitalRead(CLK);

  // Si l'état a changé et que c'est un front montant (passage à 1)
  if (currentStateCLK != lastStateCLK  && currentStateCLK == 1){

    // Détermination du sens de rotation
    if (digitalRead(DT) != currentStateCLK) {
      // Sens Horaire : Accélérer
      encoderValue--; 
    } else {
      // Sens Anti-Horaire : Ralentir
      encoderValue++; 
    }

    // Limites de sécurité (Vitesse min 1, max 20)
    if (encoderValue < 1) encoderValue = 1; 
    if (encoderValue > 20) encoderValue = 20;

    // Envoi de la commande de vitesse au PC (Format "V6")
    Serial.print("V");
    Serial.println(encoderValue);
  }
  // Mise à jour de l'état précédent du CLK
  lastStateCLK = currentStateCLK;


  // ---------------------------------------------------------
  // 4. RECEPTION SERIAL (Score / Morts)
  // ---------------------------------------------------------
  // On lit tant qu'il y a des données pour vider le buffer
  while (Serial.available()) {
    char c = (char)Serial.read();
    
    if (c == 'S') {
      int val = Serial.parseInt();
      if (val > 99) val = 99; 
      globalScore = val;
    }
    
    else if (c == 'D') {
      int val = Serial.parseInt();
      if (val > 99) val = 99;
      globalDeaths = val;
    }
  }


  // ---------------------------------------------------------
  // 5. UPDATE DISPLAY
  // ---------------------------------------------------------
  // Score à gauche, Morts à droite (Format 00.00)
  int displayValue = (globalScore * 100) + globalDeaths;
  sevseg.setNumber(displayValue, 2);
}