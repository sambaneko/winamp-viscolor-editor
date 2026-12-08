# Winamp Viscolor Editor

This is a primarily vibe coded app for configuring visualizer color settings in Winamp skins.  I had made a tool for the same purpose when I was a teenager - it was very janky, but workable for me.  Since I wanted to present something for others to use though, I thought it should be nicer, and made this.  You can check out [the built app on my site](https://winamp.spacecatsamba.com/resources/viscolor-editor/).

## Usage

Click on the gradient bars to add color stops - up to 16 for the analyzer, and up to 5 for the oscilloscope.  Adjust each stop's color by clicking on the sample square in the list, which will bring up a color picker, or by editing its RGB values directly.

When you're done, select either "Classic" or "Modern" format depending on the type of skin you're working on, and click the "Create" button to output either viscolor.txt (for Classic skins, which you can include directly in your skin) or viscolor.xml (for Modern skins, from which you should copy the markup and paste it in the right spot in your skin).