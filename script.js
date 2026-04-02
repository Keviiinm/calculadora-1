/* =============================================
   script.js — Lógica de la calculadora
   Usa event delegation y funciones limpias.
   No usa eval() — calcula de forma segura.
   ============================================= */

// ─── REFERENCIAS AL DOM ────────────────────────────────────────────────────
const displayValue      = document.getElementById('display-value');
const displayExpression = document.getElementById('display-expression');
const display           = document.querySelector('.display');
const themeToggle       = document.getElementById('theme-toggle');
const themeLabel        = document.getElementById('theme-label');
const body              = document.body;

// ─── ESTADO DE LA CALCULADORA ──────────────────────────────────────────────
// Toda la información de la operación actual vive en este objeto
const state = {
  currentValue:   '0',    // Número que se está escribiendo
  previousValue:  '',     // Número antes del operador
  operator:       null,   // Operador seleccionado (+, -, *, /)
  shouldReset:    false,  // ¿El próximo dígito debe reemplazar el display?
  justCalculated: false,  // ¿Se acaba de pulsar "=" ?
};

// ─── ACTUALIZAR PANTALLA ────────────────────────────────────────────────────
/**
 * Renderiza el estado actual en el display.
 * Ajusta el tamaño de fuente si el número es muy largo.
 */
function updateDisplay() {
  displayValue.textContent = formatNumber(state.currentValue);

  // Ajuste dinámico de fuente según longitud
  const len = state.currentValue.length;
  displayValue.classList.toggle('small',  len > 9);
  displayValue.classList.toggle('xsmall', len > 13);
}

/**
 * Devuelve el símbolo visible del operador (no el operador interno).
 */
function operatorSymbol(op) {
  const symbols = { '+': '+', '-': '−', '*': '×', '/': '÷' };
  return symbols[op] ?? op;
}

/**
 * Formatea el número: agrega separadores de miles si no tiene punto decimal.
 * Ejemplo: 1000000 → "1,000,000"
 */
function formatNumber(numStr) {
  if (numStr === 'Error') return 'Error';

  // Si termina en "." conservamos el punto (el usuario lo acaba de escribir)
  const endsWithDot = numStr.endsWith('.');
  const [intPart, decPart] = numStr.split('.');

  // Formatear la parte entera con separadores locales
  const formattedInt = Number(intPart).toLocaleString('es-MX', { maximumFractionDigits: 0 });

  if (decPart !== undefined) return `${formattedInt}.${decPart}`;
  if (endsWithDot)           return `${formattedInt}.`;
  return formattedInt;
}

// ─── HANDLERS DE BOTONES ───────────────────────────────────────────────────

/**
 * Añade un dígito al número actual.
 * Respeta el límite de 16 caracteres para evitar overflow.
 */
function handleDigit(digit) {
  // Si se calculo un resultado y el usuario empieza a escribir, reiniciamos
  if (state.justCalculated) {
    state.currentValue  = digit === '0' ? '0' : digit;
    state.justCalculated = false;
    state.operator       = null;
    state.previousValue  = '';
    displayExpression.textContent = '';
    updateDisplay();
    return;
  }

  if (state.shouldReset) {
    // Después de elegir operador, el siguiente dígito empieza un número nuevo
    state.currentValue = digit;
    state.shouldReset  = false;
  } else {
    // Evitar más de un cero al inicio y limitar longitud
    if (state.currentValue === '0' && digit !== '.') {
      state.currentValue = digit;
    } else if (state.currentValue.length < 16) {
      state.currentValue += digit;
    }
  }

  updateDisplay();
}

/**
 * Agrega el punto decimal si aún no existe.
 */
function handleDecimal() {
  if (state.shouldReset) {
    state.currentValue = '0.';
    state.shouldReset  = false;
    updateDisplay();
    return;
  }
  if (state.justCalculated) {
    state.currentValue   = '0.';
    state.justCalculated = false;
    state.operator       = null;
    state.previousValue  = '';
    displayExpression.textContent = '';
  }
  // Solo agregar punto si no existe ya
  if (!state.currentValue.includes('.')) {
    state.currentValue += '.';
  }
  updateDisplay();
}

/**
 * Guarda el operador elegido y el número actual,
 * o encadena operaciones si ya hay un operador activo.
 */
function handleOperator(op) {
  // Si hay un operador activo y el usuario no reinició aún → calcular primero
  if (state.operator && !state.shouldReset) {
    calculate();
  }

  // Guardamos el valor actual como operando izquierdo
  state.previousValue = state.currentValue;
  state.operator      = op;
  state.shouldReset   = true;
  state.justCalculated = false;

  // Mostramos la expresión en la línea superior del display
  displayExpression.textContent =
    `${formatNumber(state.previousValue)} ${operatorSymbol(op)}`;

  // Resaltar el botón del operador activo
  highlightOperator(op);

  updateDisplay();
}

/**
 * Realiza el cálculo usando los dos operandos y el operador almacenados.
 * Evita el uso de eval() operando directamente con Number.
 */
function calculate() {
  if (!state.operator || state.previousValue === '') return;

  const prev = parseFloat(state.previousValue);
  const curr = parseFloat(state.currentValue);
  let result;

  // ─ Operaciones básicas ─
  switch (state.operator) {
    case '+': result = prev + curr; break;
    case '-': result = prev - curr; break;
    case '*': result = prev * curr; break;
    case '/':
      if (curr === 0) {
        showError();  // División por cero
        return;
      }
      result = prev / curr;
      break;
    default:
      return;
  }

  // Mostrar expresión completa en la línea superior
  displayExpression.textContent =
    `${formatNumber(state.previousValue)} ${operatorSymbol(state.operator)} ${formatNumber(state.currentValue)} =`;

  // Evitar imprecisiones de punto flotante (ej: 0.1 + 0.2 → 0.3, no 0.30000000004)
  result = parseFloat(result.toPrecision(12));

  // Convertir a string (sin notación científica para números normales)
  state.currentValue   = String(result);
  state.operator       = null;
  state.previousValue  = '';
  state.shouldReset    = true;
  state.justCalculated = true;

  clearOperatorHighlight();
  updateDisplay();
}

/**
 * Aplica porcentaje al valor actual.
 * Si hay un operador activo, calcula el % relativo al operando anterior.
 */
function handlePercent() {
  let value = parseFloat(state.currentValue);

  if (state.operator && state.previousValue !== '') {
    // Relativo: 200 + 10% → 200 + 20
    value = (parseFloat(state.previousValue) * value) / 100;
  } else {
    // Absoluto: 50% → 0.5
    value = value / 100;
  }

  state.currentValue = String(parseFloat(value.toPrecision(12)));
  updateDisplay();
}

/**
 * Cambia el signo del número actual (positivo ↔ negativo).
 */
function handleSign() {
  if (state.currentValue === '0' || state.currentValue === 'Error') return;
  state.currentValue = state.currentValue.startsWith('-')
    ? state.currentValue.slice(1)
    : '-' + state.currentValue;
  updateDisplay();
}

/**
 * Borra el último carácter del número actual (tecla DEL).
 */
function handleDelete() {
  if (state.currentValue === 'Error' || state.shouldReset) {
    handleClear();
    return;
  }
  if (state.currentValue.length <= 1) {
    state.currentValue = '0';
  } else {
    state.currentValue = state.currentValue.slice(0, -1);
  }
  updateDisplay();
}

/**
 * Reinicia completamente la calculadora (tecla CLR).
 */
function handleClear() {
  state.currentValue   = '0';
  state.previousValue  = '';
  state.operator       = null;
  state.shouldReset    = false;
  state.justCalculated = false;
  displayExpression.textContent = '';
  clearOperatorHighlight();
  updateDisplay();
}

/**
 * Muestra "Error" en el display y hace vibrar la pantalla.
 */
function showError() {
  state.currentValue   = 'Error';
  state.previousValue  = '';
  state.operator       = null;
  state.shouldReset    = true;
  state.justCalculated = false;
  displayExpression.textContent = 'División por cero';
  clearOperatorHighlight();
  updateDisplay();

  // Animación de sacudida en el display
  display.classList.add('error');
  display.addEventListener('animationend', () => display.classList.remove('error'), { once: true });
}

// ─── RESALTADO DE OPERADOR ACTIVO ─────────────────────────────────────────

/** Aplica clase "active" solo al operador seleccionado. */
function highlightOperator(op) {
  clearOperatorHighlight();
  const symbols = { '+': 'btn-add', '-': 'btn-subtract', '*': 'btn-multiply', '/': 'btn-divide' };
  const id = symbols[op];
  if (id) document.getElementById(id)?.classList.add('active');
}

/** Quita el resaltado de todos los operadores. */
function clearOperatorHighlight() {
  document.querySelectorAll('.btn-operator').forEach(btn => btn.classList.remove('active'));
}

// ─── EVENT DELEGATION ─────────────────────────────────────────────────────
/**
 * Un solo listener en la grilla escucha todos los botones.
 * Más eficiente que un listener por botón.
 */
document.querySelector('.buttons-grid').addEventListener('click', (e) => {
  const btn = e.target.closest('.btn');
  if (!btn) return;

  const action = btn.dataset.action;
  const value  = btn.dataset.value;

  // Pequeña animación de feedback visual al presionar
  animateButton(btn);

  if (action) {
    // Botones con acción específica
    switch (action) {
      case 'clear':   handleClear();   break;
      case 'delete':  handleDelete();  break;
      case 'percent': handlePercent(); break;
      case 'sign':    handleSign();    break;
      case 'decimal': handleDecimal(); break;
      case 'equals':  calculate();     break;
    }
  } else if (btn.classList.contains('btn-operator')) {
    // Botones de operador
    handleOperator(value);
  } else if (btn.classList.contains('btn-number')) {
    // Botones numéricos
    handleDigit(value);
  }
});

/**
 * Añade micro-animación de "pop" al botón presionado.
 */
function animateButton(btn) {
  btn.style.transform = 'scale(0.93)';
  setTimeout(() => { btn.style.transform = ''; }, 120);
}

// ─── SOPORTE DE TECLADO ────────────────────────────────────────────────────
/**
 * Permite usar la calculadora con el teclado físico.
 */
document.addEventListener('keydown', (e) => {
  // Prevenir desplazamiento de página con flechas o espacio
  if ([' ', 'Enter', 'Backspace'].includes(e.key)) e.preventDefault();

  const digits   = ['0','1','2','3','4','5','6','7','8','9'];
  const operators = ['+', '-', '*', '/'];

  if (digits.includes(e.key))     { handleDigit(e.key);           animateKeyBtn(e.key); }
  else if (operators.includes(e.key)) { handleOperator(e.key);     animateKeyBtn(e.key); }
  else if (e.key === '.')          { handleDecimal();               animateKeyBtn('.'); }
  else if (e.key === 'Enter' || e.key === '=') { calculate();       animateKeyBtn('='); }
  else if (e.key === 'Backspace')  { handleDelete();                animateKeyBtn('del'); }
  else if (e.key === 'Escape')     { handleClear();                 animateKeyBtn('clr'); }
  else if (e.key === '%')          { handlePercent(); }
});

/**
 * Anima visualmente el botón correspondiente a la tecla presionada.
 */
function animateKeyBtn(key) {
  const keyMap = {
    '0': 'btn-0', '1': 'btn-1', '2': 'btn-2', '3': 'btn-3', '4': 'btn-4',
    '5': 'btn-5', '6': 'btn-6', '7': 'btn-7', '8': 'btn-8', '9': 'btn-9',
    '+': 'btn-add', '-': 'btn-subtract', '*': 'btn-multiply', '/': 'btn-divide',
    '.': 'btn-decimal', '=': 'btn-equals', 'del': 'btn-delete', 'clr': 'btn-clear',
  };
  const id = keyMap[key];
  if (!id) return;
  const btn = document.getElementById(id);
  if (btn) animateButton(btn);
}

// ─── TOGGLE TEMA CLARO / OSCURO ───────────────────────────────────────────
themeToggle.addEventListener('click', () => {
  const isDark = body.classList.toggle('dark-mode');
  body.classList.toggle('light-mode', !isDark);

  // Actualizar la etiqueta del toggle
  themeLabel.textContent = isDark ? '🌙 Oscuro' : '☀️ Claro';

  // Guardar preferencia en localStorage para persistir entre recargas
  localStorage.setItem('theme', isDark ? 'dark' : 'light');
});

// ─── RESTAURAR TEMA AL CARGAR ─────────────────────────────────────────────
(function initTheme() {
  const saved = localStorage.getItem('theme');
  // También respetar la preferencia del sistema operativo
  const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;

  if (saved === 'dark' || (!saved && prefersDark)) {
    body.classList.add('dark-mode');
    body.classList.remove('light-mode');
    themeLabel.textContent = '🌙 Oscuro';
  }
})();

// ─── INICIALIZAR DISPLAY ──────────────────────────────────────────────────
updateDisplay();
