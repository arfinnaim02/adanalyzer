#!/usr/bin/env python3
"""
Facebook Ad Analyzer - Server Startup Script
"""

import os
import sys
import subprocess
import webbrowser
import time
from pathlib import Path

def check_requirements():
    """Check if required packages are installed"""
    required_packages = [
        'fastapi',
        'uvicorn',
        'aiohttp',
        'aiofiles',
        'pydantic'
    ]
    
    missing_packages = []
    
    for package in required_packages:
        try:
            __import__(package)
        except ImportError:
            missing_packages.append(package)
    
    if missing_packages:
        print("Missing required packages:")
        for package in missing_packages:
            print(f"   - {package}")
        print("\nInstalling missing packages...")
        
        try:
            subprocess.check_call([
                sys.executable, "-m", "pip", "install", "-r", "requirements.txt"
            ])
            print("All packages installed successfully!")
        except subprocess.CalledProcessError:
            print("Failed to install packages. Please run:")
            print("   pip install -r requirements.txt")
            return False
    
    return True

def start_server():
    """Start the FastAPI server"""
    print("Starting Facebook Ad Analyzer Server...")
    print("=" * 50)
    
    # Get the project root directory (where this script is located)
    project_root = Path(__file__).parent
    
    # Start server from project root, but specify the backend module
    try:
        import uvicorn
        
        print("Server starting at: http://localhost:8000")
        print("Opening web interface...")
        
        # Open browser after a short delay
        def open_browser():
            time.sleep(2)
            webbrowser.open("http://localhost:8000")
        
        import threading
        browser_thread = threading.Thread(target=open_browser)
        browser_thread.daemon = True
        browser_thread.start()
        
        # Start the server from project root with backend.main module
        uvicorn.run(
            "backend.main:app",
            host="0.0.0.0",
            port=8000,
            reload=True,
            log_level="info",
            reload_dirs=[str(project_root)]
        )
        
    except KeyboardInterrupt:
        print("\nServer stopped by user")
    except Exception as e:
        print(f"Error starting server: {e}")
        return False
    
    return True

def main():
    """Main function"""
    print("Facebook Ad Analyzer - Professional Edition")
    print("=" * 50)
    
    # Check if we're in the right directory
    if not Path("backend/main.py").exists():
        print("ERROR: Please run this script from the project root directory")
        print("   Expected structure:")
        print("   - backend/main.py")
        print("   - frontend/index.html")
        print("   - ad_response.py")
        return
    
    # Check requirements
    if not check_requirements():
        return
    
    print("All requirements satisfied!")
    print()
    
    # Start server
    start_server()

if __name__ == "__main__":
    main()
