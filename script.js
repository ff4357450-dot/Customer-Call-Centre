// DOM Elements
const stack1El = document.getElementById('stack-1');
const stack2El = document.getElementById('stack-2');
const count1El = document.getElementById('s1-count');
const count2El = document.getElementById('s2-count');

const nameInput = document.getElementById('caller-name');
const btnEnqueue = document.getElementById('btn-enqueue');
const toggleTraffic = document.getElementById('auto-traffic-toggle');
const statusMessage = document.getElementById('status-message');

const agentsGrid = document.getElementById('agents-grid');
const logList = document.getElementById('processed-list');
const animLayer = document.getElementById('animation-layer');
const transferIcon = document.getElementById('transfer-icon');

// Stat Elements
const statWaitTime = document.getElementById('stat-wait-time');
const statQueueSize = document.getElementById('stat-queue-size');
const statHandled = document.getElementById('stat-handled');

// Simulation State
let stack1 = [];
let stack2 = [];
let callCounter = 1;
let totalWaitTime = 0;
let handledCount = 0;

let isTransferring = false;
let autoTrafficInterval = null;

// Name Generator Bank
const FIRST_NAMES = ["Aryan", "Ajay", "Yash", "Arunim", "Rahul", "Rohit", "saloni", "Himanshi", "Ashish", "Pankaj"];

// Agents Pool
const agents = [
    { id: 1, name: "A1", status: "idle", currentCall: null },
    { id: 2, name: "A2", status: "idle", currentCall: null },
    { id: 3, name: "A3", status: "idle", currentCall: null }
];

// Initialize
function init() {
    renderAgents();
    setInterval(updateStats, 500);
    setInterval(agentWorkerLoop, 1000); // Agents look for work every second
}

// ---------------------------
// CORE TWO-STACK QUEUE LOGIC
// ---------------------------

function enqueue(name) {
    name = name.trim() || FIRST_NAMES[Math.floor(Math.random() * FIRST_NAMES.length)];
    
    const call = {
        id: `C${callCounter.toString().padStart(3, '0')}`,
        name: name,
        enqueuedAt: Date.now()
    };
    callCounter++;

    // Two Stacks Logic: Push to Stack 1
    stack1.push(call);
    
    logStatus(`Incoming call: ${call.name} appended to Stack 1 (Inbox)`);
    renderStacks();
    nameInput.value = '';
    nameInput.focus();
}

// Internal dequeue logic to be called by Agents
async function dequeue() {
    if (isTransferring) return null; // Block dequeue while stacks are transferring
    
    if (stack2.length === 0 && stack1.length === 0) {
        return null;
    }

    // Two Stacks Logic: If Stack 2 is empty, transfer all from Stack 1 backwards
    if (stack2.length === 0) {
        isTransferring = true;
        logStatus("Stack 2 empty. Transferring O(N) items from Stack 1 to Stack 2...");
        transferIcon.classList.add('active');

        while (stack1.length > 0) {
            const item = stack1.pop();
            renderStacks();
            
            // Visual float to Stack 2
            await simulateVisualTransfer(item);
            
            stack2.push(item);
            renderStacks();
            await sleep(200); // tick delay
        }
        
        transferIcon.classList.remove('active');
        logStatus("Transfer complete. Inbox moved to Outbox.");
        isTransferring = false;
        await sleep(400); // pause before actual dequeue
    }

    // Stack 2 definitely has oldest item at the top now
    return stack2.pop();
}

// ---------------------------
// AGENT SIMULATION LOOP
// ---------------------------

async function agentWorkerLoop() {
    // Each idle agent attempts to pull a call
    for (let agent of agents) {
        if (agent.status === 'idle' && !isTransferring && (stack1.length > 0 || stack2.length > 0)) {
            agent.status = 'busy';
            renderAgents();
            
            const call = await dequeue();
            
            if (call) {
                // Agent got a call!
                agent.currentCall = call;
                renderStacks(); // Reflect pop visually
                renderAgents();
                
                const waitTime = Math.floor((Date.now() - call.enqueuedAt) / 1000);
                totalWaitTime += waitTime;
                
                // Simulate processing time
                const processingTime = Math.floor(Math.random() * 3000) + 2000;
                
                setTimeout(() => {
                    // Processing complete
                    completeCall(agent, call, waitTime);
                }, processingTime);
            } else {
                // False alarm, queue might have been emptied by another agent async
                agent.status = 'idle';
                renderAgents();
            }
        }
    }
}

function completeCall(agent, call, waitTime) {
    agent.status = 'idle';
    agent.currentCall = null;
    handledCount++;
    
    // Create Log
    const div = document.createElement('div');
    div.className = 'log-item';
    div.innerHTML = `
        <div><strong>${call.id}</strong> ${call.name}</div>
        <div>Wait: ${waitTime}s | By: ${agent.name}</div>
    `;
    logList.prepend(div);
    if(logList.children.length > 15) logList.lastElementChild.remove();
    
    renderAgents();
    logStatus(`Call ${call.id} processed by ${agent.name}.`);
}

// ---------------------------
// UI RENDERERS
// ---------------------------

function renderStacks() {
    // Render Stack 1
    stack1El.innerHTML = '';
    stack1.forEach(c => {
        stack1El.appendChild(createCallNode(c));
    });
    count1El.textContent = stack1.length;

    // Render Stack 2
    stack2El.innerHTML = '';
    stack2.forEach(c => {
        stack2El.appendChild(createCallNode(c));
    });
    count2El.textContent = stack2.length;
}

function createCallNode(call) {
    const div = document.createElement('div');
    div.className = 'call-item';
    div.id = `ui-${call.id}`;
    
    const waitSeconds = Math.floor((Date.now() - call.enqueuedAt) / 1000);
    
    div.innerHTML = `
        <div>
            <span>${call.name}</span>
            <span class="call-time">${waitSeconds}s wait</span>
        </div>
        <span class="call-id">${call.id}</span>
    `;
    return div;
}

function renderAgents() {
    agentsGrid.innerHTML = '';
    agents.forEach(agent => {
        const div = document.createElement('div');
        div.className = 'agent-card';
        div.innerHTML = `
            <div class="agent-avatar">${agent.name}</div>
            <div class="agent-status ${agent.status}">${agent.status.toUpperCase()}</div>
            <div class="agent-task">${agent.currentCall ? `${agent.currentCall.id} - ${agent.currentCall.name}` : 'Waiting for calls...'}</div>
        `;
        agentsGrid.appendChild(div);
    });
}

function updateStats() {
    const queueSize = stack1.length + stack2.length;
    statQueueSize.textContent = queueSize;
    statHandled.textContent = handledCount;
    
    if (handledCount > 0) {
        statWaitTime.textContent = (totalWaitTime / handledCount).toFixed(1) + 's';
    }
    
    // Update live wait times on UI cards
    const calls = document.querySelectorAll('.call-time');
    calls.forEach(timeEl => {
        // Just force a re-render subtly if needed, but standard logic captures wait time on render anyway
    });
}

function logStatus(msg) {
    statusMessage.textContent = msg;
}

// ---------------------------
// VISUAL FX
// ---------------------------

function simulateVisualTransfer(callObj) {
    return new Promise(resolve => {
        // Find ghost origin
        const startRect = stack1El.getBoundingClientRect();
        const endRect = stack2El.getBoundingClientRect();
        
        const floatItem = document.createElement('div');
        floatItem.className = 'call-item';
        floatItem.style.position = 'absolute';
        floatItem.style.width = '200px';
        floatItem.style.background = 'linear-gradient(135deg, #8b5cf6, #be185d)';
        floatItem.style.left = (startRect.left + startRect.width/2 - 100) + 'px';
        floatItem.style.top = (startRect.top + 20) + 'px';
        floatItem.style.zIndex = 1000;
        floatItem.innerHTML = `<span>${callObj.name}</span><span class="call-id">${callObj.id}</span>`;
        
        animLayer.appendChild(floatItem);
        
        const anim = floatItem.animate([
            { transform: 'translate(0, 0) scale(1)' },
            { transform: `translate(${endRect.left - startRect.left}px, ${endRect.top - startRect.top + endRect.height - 50}px) scale(0.9)`, opacity: 0.5 }
        ], {
            duration: 400,
            easing: 'ease-in-out'
        });
        
        anim.onfinish = () => {
            floatItem.remove();
            resolve();
        };
    });
}

function sleep(ms) {
    return new Promise(r => setTimeout(r, ms));
}

// ---------------------------
// EVENT LISTENERS
// ---------------------------

btnEnqueue.addEventListener('click', () => enqueue(nameInput.value));
nameInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') enqueue(nameInput.value);
});

toggleTraffic.addEventListener('change', (e) => {
    if (e.target.checked) {
        logStatus("Automatic Activated.");
        // Make random calls every 2-4 seconds
        autoTrafficInterval = setInterval(() => {
            enqueue('');
        }, Math.random() * 2000 + 1500);
    } else {
        logStatus("Auto-Traffic Simulator Deactivated.");
        clearInterval(autoTrafficInterval);
    }
});

// Boot
init();
