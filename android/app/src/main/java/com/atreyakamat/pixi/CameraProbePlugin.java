package com.atreyakamat.pixi;

import android.content.Context;
import android.graphics.Rect;
import android.hardware.camera2.CameraAccessException;
import android.hardware.camera2.CameraCharacteristics;
import android.hardware.camera2.CameraManager;
import android.hardware.camera2.CameraMetadata;
import android.os.Build;
import android.util.Range;
import android.util.SizeF;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.util.Set;

/**
 * A read-only look at the cameras Android lets this app see.
 *
 * The browser layer shows one back camera on some phones that have three. Whether the other lenses can be
 * reached at all depends on how the phone maker exposes them: as separate camera ids, as physical ids inside
 * one logical camera, as a zoom range below 1x, or not at all. This reports exactly that, so the next step
 * is decided from facts about the phone instead of guesses. It opens no camera and needs no permission.
 */
@CapacitorPlugin(name = "CameraProbe")
public class CameraProbePlugin extends Plugin {

    @PluginMethod
    public void probe(PluginCall call) {
        CameraManager mgr = (CameraManager) getContext().getSystemService(Context.CAMERA_SERVICE);
        JSObject out = new JSObject();
        out.put("manufacturer", Build.MANUFACTURER);
        out.put("model", Build.MODEL);
        out.put("sdk", Build.VERSION.SDK_INT);
        JSArray cams = new JSArray();
        try {
            for (String id : mgr.getCameraIdList()) {
                cams.put(describe(mgr, id, false));
            }
        } catch (CameraAccessException | RuntimeException e) {
            out.put("error", String.valueOf(e));
        }
        out.put("cameras", cams);
        call.resolve(out);
    }

    private JSObject describe(CameraManager mgr, String id, boolean isPhysical) {
        JSObject o = new JSObject();
        o.put("id", id);
        if (isPhysical) o.put("physical", true);
        try {
            CameraCharacteristics c = mgr.getCameraCharacteristics(id);
            Integer facing = c.get(CameraCharacteristics.LENS_FACING);
            o.put("facing", facing == null ? "unknown" : facing == CameraMetadata.LENS_FACING_BACK ? "back" : facing == CameraMetadata.LENS_FACING_FRONT ? "front" : "external");
            Integer level = c.get(CameraCharacteristics.INFO_SUPPORTED_HARDWARE_LEVEL);
            if (level != null) o.put("hardwareLevel", level);

            float[] focal = c.get(CameraCharacteristics.LENS_INFO_AVAILABLE_FOCAL_LENGTHS);
            SizeF sensor = c.get(CameraCharacteristics.SENSOR_INFO_PHYSICAL_SIZE);
            if (focal != null && focal.length > 0) {
                o.put("focalMm", round(focal[0]));
                // Full-frame equivalent: 36 mm sensor width scaled by this sensor's width. 24 is a typical main lens.
                if (sensor != null && sensor.getWidth() > 0) o.put("equiv35mm", round(focal[0] * 36f / sensor.getWidth()));
            }
            if (sensor != null) o.put("sensorMm", round(sensor.getWidth()) + "x" + round(sensor.getHeight()));
            Rect arr = c.get(CameraCharacteristics.SENSOR_INFO_ACTIVE_ARRAY_SIZE);
            if (arr != null) o.put("activeArray", arr.width() + "x" + arr.height());
            Float maxZoom = c.get(CameraCharacteristics.SCALER_AVAILABLE_MAX_DIGITAL_ZOOM);
            if (maxZoom != null) o.put("maxDigitalZoom", round(maxZoom));

            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
                Range<Float> zr = c.get(CameraCharacteristics.CONTROL_ZOOM_RATIO_RANGE);
                if (zr != null) o.put("zoomRatioRange", round(zr.getLower()) + " to " + round(zr.getUpper()));
            }

            int[] caps = c.get(CameraCharacteristics.REQUEST_AVAILABLE_CAPABILITIES);
            boolean logical = false;
            if (caps != null) for (int cap : caps) if (cap == CameraMetadata.REQUEST_AVAILABLE_CAPABILITIES_LOGICAL_MULTI_CAMERA) logical = true;
            o.put("logicalMultiCamera", logical);

            if (!isPhysical && Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
                Set<String> phys = c.getPhysicalCameraIds();
                JSArray list = new JSArray();
                for (String pid : phys) list.put(describe(mgr, pid, true)); // each reports itself, or why it could not
                o.put("physicalCameras", list);
            }
        } catch (CameraAccessException | IllegalArgumentException | SecurityException e) {
            // A physical id that exists inside a logical camera but is not exposed to apps lands here. That is the answer.
            o.put("accessible", false);
            o.put("reason", e.getClass().getSimpleName());
        }
        return o;
    }

    private static double round(float v) { return Math.round(v * 100f) / 100.0; }
}
