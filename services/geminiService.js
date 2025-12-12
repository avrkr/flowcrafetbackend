import { GoogleGenerativeAI } from '@google/generative-ai';

/**
 * Gemini AI Service
 * Integrates with Google's Gemini AI for flow generation and suggestions
 */
class GeminiService {
    constructor() {
        this.initialized = false;
        this.enabled = false;
    }

    /**
     * Initialize the service (called on first use)
     */
    initialize() {
        if (this.initialized) {
            return;
        }

        this.apiKey = process.env.GEMINI_API_KEY;

        if (!this.apiKey) {
            console.warn('⚠️  GEMINI_API_KEY not set. AI features will be disabled.');
            this.enabled = false;
            this.initialized = true;
            return;
        }

        try {
            this.genAI = new GoogleGenerativeAI(this.apiKey);
            this.model = this.genAI.getGenerativeModel({ model: 'gemini-2.5-flash' });
            this.enabled = true;
            console.log('✅ Gemini AI Service initialized successfully');
            console.log(`   API Key: ${this.apiKey.substring(0, 10)}...`);
        } catch (error) {
            console.error('❌ Error initializing Gemini:', error.message);
            this.enabled = false;
        }

        this.initialized = true;
    }

    /**
     * Check if Gemini is enabled
     */
    isEnabled() {
        if (!this.initialized) {
            this.initialize();
        }
        return this.enabled;
    }



    /**
     * Generate a flow from text description
     * @param {string} description - User's description of the desired flow
     * @param {string} flowType - Type of flow (e.g., 'call-flow', 'user-journey', 'decision-tree')
     * @returns {Promise<Object>} Generated flow structure with nodes and edges
     */
    async generateFlow(description, flowType = 'workflow') {
        if (!this.initialized) {
            this.initialize();
        }

        if (!this.enabled) {
            throw new Error('Gemini AI is not enabled. Please set GEMINI_API_KEY.');
        }


        const prompt = `You are an expert at creating beautiful, organized visual flow diagrams. Generate a clean, well-structured flow diagram.

Description: ${description}
Flow Type: ${flowType}

LAYOUT RULES - VERY IMPORTANT FOR SPACING:
1. Start at position x=500, y=100 (centered, top with margin)
2. Each level goes DOWN by 280px (y increases) - LARGE SPACING
3. For parallel nodes, spread horizontally with 400px gap: x=200, x=600, x=1000
4. Keep flows VERTICAL (top to bottom) for clarity
5. Use these exact positions for MAXIMUM SPACING:
   - Level 1 (Start): y=100
   - Level 2: y=380
   - Level 3: y=660
   - Level 4: y=940
   - Level 5: y=1220
   - Level 6: y=1500

NODE TYPES:
- start: Entry point (use ONCE at top)
- action: Process steps (blue, most common)
- decision: Yes/No branching (creates parallel paths)
- api: External API calls (purple)
- end: Exit point (use at bottom)

Return ONLY this exact JSON structure:
{
  "name": "Clear Descriptive Name",
  "description": "What this flow does",
  "nodes": [
    {
      "id": "start-1",
      "type": "start",
      "position": { "x": 500, "y": 100 },
      "data": {
        "label": "Start Point",
        "description": "Entry description",
        "color": "#10b981"
      }
    },
    {
      "id": "action-1",
      "type": "action",
      "position": { "x": 500, "y": 380 },
      "data": {
        "label": "Action Name",
        "description": "What this does",
        "color": "#3b82f6"
      }
    }
  ],
  "edges": [
    {
      "id": "e-start-1-action-1",
      "source": "start-1",
      "target": "action-1",
      "type": "smoothstep",
      "animated": true
    }
  ]
}

CRITICAL REQUIREMENTS:
1. ONLY valid JSON (no markdown, no explanations)
2. Use EXACT position coordinates for clean layout
3. IDs must be unique and match in edges
4. Start with ONE start node at top
5. End with ONE or more end nodes at bottom
6. Keep flow VERTICAL (top-to-bottom)
7. Add detailed labels and descriptions
8. Use appropriate colors per node type

Generate the flow now:`;

        try {
            const result = await this.model.generateContent(prompt);
            const response = await result.response;
            const text = response.text();

            let jsonText = text.trim();

            // Remove markdown code blocks if present
            if (jsonText.startsWith('```json')) {
                jsonText = jsonText.replace(/```json\n?/g, '').replace(/```\n?/g, '');
            } else if (jsonText.startsWith('```')) {
                jsonText = jsonText.replace(/```\n?/g, '');
            }

            const flowData = JSON.parse(jsonText);

            // Validate the structure
            if (!flowData.nodes || !flowData.edges) {
                throw new Error('Invalid flow structure returned from AI');
            }

            return flowData;
        } catch (error) {
            console.error('Error generating flow with Gemini:', error);
            throw new Error(`Failed to generate flow: ${error.message}`);
        }
    }

    /**
     * Suggest improvements for an existing flow
     * @param {Object} flow - Current flow with nodes and edges
     * @returns {Promise<Object>} Suggestions for improvement
     */
    async suggestImprovements(flow) {
        if (!this.enabled) {
            throw new Error('Gemini AI is not enabled. Please set GEMINI_API_KEY.');
        }

        const prompt = `
Analyze this flow diagram and suggest improvements:

Flow Name: ${flow.name}
Nodes: ${flow.nodes.length}
Edges: ${flow.edges.length}

Current Structure:
${JSON.stringify({ nodes: flow.nodes, edges: flow.edges }, null, 2)}

Provide suggestions in this JSON format:
{
  "validationIssues": ["List of validation issues"],
  "improvements": ["List of suggested improvements"],
  "missingSteps": ["Potentially missing steps"],
  "optimizations": ["Ways to optimize the flow"]
}

IMPORTANT: Return ONLY valid JSON, no markdown.
`;

        try {
            const result = await this.model.generateContent(prompt);
            const response = await result.response;
            let text = response.text().trim();

            // Remove markdown if present
            if (text.startsWith('```json')) {
                text = text.replace(/```json\n?/g, '').replace(/```\n?/g, '');
            } else if (text.startsWith('```')) {
                text = text.replace(/```\n?/g, '');
            }

            return JSON.parse(text);
        } catch (error) {
            console.error('Error getting suggestions from Gemini:', error);
            throw new Error(`Failed to get suggestions: ${error.message}`);
        }
    }

    /**
     * Convert text description to realistic wireframe/webpage mockup data
     * @param {string} description - Description of the webpage/wireframe
     * @returns {Promise<Object>} Wireframe structure with components
     */
    async generateWireframe(description) {
        if (!this.enabled) {
            throw new Error('Gemini AI is not enabled. Please set GEMINI_API_KEY.');
        }

        const prompt = `You are a professional UX/UI designer creating a WEBPAGE WIREFRAME. Create a visual representation of a website page structure.

Description: ${description}

WIREFRAME LAYOUT (Webpage Structure):
Create nodes representing UI COMPONENTS arranged like a real webpage:

ROW 1 (Header) - y=50:
- x=100: Logo/Brand
- x=400: Navigation Menu  
- x=700: User Account

ROW 2 (Hero/Banner) - y=200:
- x=400: Main Hero Section (full width representation)

ROW 3 (Content Section 1) - y=380:
- x=150: Feature Card 1
- x=400: Feature Card 2
- x=650: Feature Card 3

ROW 4 (Content Section 2) - y=560:
- x=250: Content Block
- x=550: Sidebar/CTA

ROW 5 (Footer) - y=740:
- x=200: Footer Links
- x=400: Social Media
- x=600: Newsletter

NODE TYPES FOR UI COMPONENTS:
- start: Page Entry (user lands here)
- action: Interactive Elements (buttons, links, forms, CTAs)
- decision: User Choices (login check, navigation choices)
- api: Data Loading (fetch products, load user data)
- end: Actions Complete (form submitted, page loaded)

EXAMPLE OUTPUT:
{
  "name": "E-commerce Homepage Wire frame",
  "description": "Homepage layout for online store",
  "nodes": [
    {
      "id": "start-1",
      "type": "start",
      "position": { "x": 400, "y": 50 },
      "data": {
        "label": "Homepage Loads",
        "description": "User lands on homepage",
        "color": "#10b981"
      }
    },
    {
      "id": "action-header",
      "type": "action",
      "position": { "x": 100, "y": 50 },
      "data": {
        "label": "Header - Logo",
        "description": "Site branding and logo",
        "color": "#3b82f6"
      }
    },
    {
      "id": "action-nav",
      "type": "action",
      "position": { "x": 400, "y": 50 },
      "data": {
        "label": "Navigation Menu",
        "description": "Main navigation links",
        "color": "#3b82f6"
      }
    },
    {
      "id": "action-hero",
      "type": "action",
      "position": { "x": 400, "y": 200 },
      "data": {
        "label": "Hero Section",
        "description": "Main banner with CTA",
        "color": "#3b82f6"
      }
    },
    {
      "id": "action-product1",
      "type": "action",
      "position": { "x": 150, "y": 380 },
      "data": {
        "label": "Product Card 1",
        "description": "Featured product display",
        "color": "#3b82f6"
      }
    }
  ],
  "edges": [
    {
      "id": "e1",
      "source": "start-1",
      "target": "action-hero",
      "type": "smoothstep",
      "animated": true
    }
  ]
}

CRITICAL RULES:
1. Return ONLY valid JSON (no markdown)
2. Create nodes for ACTUAL UI COMPONENTS (Header, Nav, Hero, Cards, Footer, etc.)
3. Use GRID LAYOUT with specific coordinates
4. Use descriptive labels (e.g., "Product Grid", "Checkout Button", "User Profile")
5. Add detailed descriptions of what each component does
6. Connect components logically (page load → header → hero → content → footer)
7. Use "action" type for most UI components
8. Use "api" for data-loading components
9. Use "decision" for user interaction points

Generate a complete webpage wireframe now:`;

        try {
            const result = await this.model.generateContent(prompt);
            const response = await result.response;
            let text = response.text().trim();

            if (text.startsWith('```json')) {
                text = text.replace(/```json\n?/g, '').replace(/```\n?/g, '');
            } else if (text.startsWith('```')) {
                text = text.replace(/```\n?/g, '');
            }

            return JSON.parse(text);
        } catch (error) {
            console.error('Error generating wireframe with Gemini:', error);
            throw new Error(`Failed to generate wireframe: ${error.message}`);
        }
    }

    /**
}
    }

    /**
     * Auto-layout optimization using AI
     * @param {Array} nodes - Current nodes
     * @returns {Promise<Array>} Optimized node positions
     */
    async optimizeLayout(nodes) {
        if (!this.enabled) {
            throw new Error('Gemini AI is not enabled. Please set GEMINI_API_KEY.');
        }

        const prompt = `
Optimize the layout positions for these flow nodes to create a clean, organized diagram:

Nodes:
${JSON.stringify(nodes, null, 2)}

Return ONLY a JSON array of nodes with optimized x,y positions.
Guidelines:
- Start nodes should be at the top
- End nodes at the bottom
- Good spacing (200px horizontally, 150px vertically)
- Aligned for readability

Return format:
[
  {
    "id": "node-id",
    "position": { "x": 250, "y": 0 }
  }
]
`;

        try {
            const result = await this.model.generateContent(prompt);
            const response = await result.response;
            let text = response.text().trim();

            if (text.startsWith('```json')) {
                text = text.replace(/```json\n?/g, '').replace(/```\n?/g, '');
            } else if (text.startsWith('```')) {
                text = text.replace(/```\n?/g, '');
            }

            return JSON.parse(text);
        } catch (error) {
            console.error('Error optimizing layout with Gemini:', error);
            throw new Error(`Failed to optimize layout: ${error.message}`);
        }
    }

    /**
     * Generate multi-page wireframe prototype
     * @param {string} description - Description of the website/app
     * @returns {Promise<Object>} Multi-page wireframe with page nodes
     */
    async generateMultiPageWireframe(description) {
        if (!this.enabled) {
            throw new Error('Gemini AI is not enabled. Please set GEMINI_API_KEY.');
        }

        const prompt = `You are creating a MULTI-PAGE WEBSITE PROTOTYPE. Generate a complete website flow with multiple connected pages.

Description: ${description}

Create a flow where EACH NODE = ONE COMPLETE WEBPAGE/SCREEN.

Use the "page" node type for each screen with this structure:
{
  "id": "page-homepage",
  "type": "page",
  "position": { "x": 400, "y": 50 },
  "data": {
    "label": "Homepage",
    "pageName": "Homepage",
    "layout": "desktop",
    "description": "Main landing page",
    "sections": [
      "Header with Logo & Navigation",
      "Hero Section with CTA",
      "Feature Cards (3 columns)",
      "Footer with links"
    ],
    "actions": [
      { "button": "Login", "goesTo": "Login Page" },
      { "button": "Sign Up", "goesTo": "Signup Page" }
    ],
    "color": "#8b5cf6"
  }
}

LAYOUT RULES:
- Arrange pages vertically: y = 50, 300, 550, 800, etc. (250px apart)
- Center horizontally: x = 400
- For branching paths, use x = 200, 400, 600

EDGES show navigation flow (button clicks, form submissions):
{
  "id": "e-homepage-login",
  "source": "page-homepage",
  "target": "page-login",
  "label": "Click Login",
  "type": "smoothstep",
  "animated": true
}

Return ONLY valid JSON:
{
  "name": "Website Name",
  "description": "Multi-page prototype",
  "nodes": [
    {
      "id": "page-home",
      "type": "page",
      "position": { "x": 400, "y": 50 },
      "data": {
        "label": "Homepage",
        "pageName": "Homepage",
        "layout": "desktop",
        "description": "Landing page",
        "sections": ["Header", "Hero", "Features", "Footer"],
        "actions": [
          { "button": "Login", "goesTo": "Login Page" }
        ]
      }
    }
  ],
  "edges": [...]
}

CRITICAL:
1. Create 3-6 pages minimum
2. Each page = separate node with "page" type
3. Show ALL sections in each page
4. List ALL clickable actions/buttons
5. Connect pages via edges (navigation flow)
6. Use descriptive section names
7. Include responsive layout type

Generate complete multi-page website now:`;

        try {
            const result = await this.model.generateContent(prompt);
            const response = await result.response;
            let text = response.text().trim();

            if (text.startsWith('```json')) {
                text = text.replace(/```json\n?/g, '').replace(/```\n?/g, '');
            } else if (text.startsWith('```')) {
                text = text.replace(/```\n?/g, '');
            }

            const data = JSON.parse(text);

            // Validate
            if (!data.nodes || !data.edges) {
                throw new Error('Invalid multi-page wireframe structure');
            }

            return data;
        } catch (error) {
            console.error('Error generating multi-page wireframe:', error);
            throw new Error(`Failed to generate multi-page wireframe: ${error.message}`);
        }
    }
}

// Export singleton instance
export default new GeminiService();
